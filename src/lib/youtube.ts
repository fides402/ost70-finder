import { google, youtube_v3 } from 'googleapis';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

class YouTubeClient {
  private youtube: youtube_v3.Youtube;
  private oauth2Client: any;

  constructor() {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) throw new Error('YOUTUBE_API_KEY not configured');

    this.youtube = google.youtube({ version: 'v3', auth: apiKey });
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.NEXTAUTH_URL + '/api/auth/callback/google'
    );
  }

  getAuthUrl(): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/youtube.force-ssl',
        'https://www.googleapis.com/auth/youtube',
      ],
      prompt: 'consent',
    });
  }

  async getTokens(code: string) {
    const { tokens } = await this.oauth2Client.getToken(code);
    return tokens;
  }

  setCredentials(tokens: any) {
    this.oauth2Client.setCredentials(tokens);
  }

  async searchVideos(artist: string, title: string, year?: number): Promise<{
    videoId: string;
    title: string;
    channelName: string;
    viewCount: number;
    duration: string;
  } | null> {
    const cacheKey = `yt_search_${artist.toLowerCase()}_${title.toLowerCase()}_${year || 'any'}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.data);
    }

    const query = year 
      ? `${artist} ${title} ${year} OST soundtrack`
      : `${artist} ${title} OST soundtrack`;

    try {
      const response = await this.youtube.search.list({
        part: ['snippet'],
        q: query,
        type: ['video'],
        videoCategoryId: '24',
        maxResults: 10,
      });

      const items = response.data.items || [];
      
      if (items.length === 0) {
        const altResponse = await this.youtube.search.list({
          part: ['snippet'],
          q: `${artist} ${title}`,
          type: ['video'],
          maxResults: 10,
        });
        
        const filtered = (altResponse.data.items || []).filter((item: any) => {
          const title = item.snippet?.title?.toLowerCase() || '';
          const desc = item.snippet?.description?.toLowerCase() || '';
          return !title.includes('playlist') && !title.includes('live');
        });
        
        if (filtered.length === 0) return null;
        
        const firstItem = filtered[0];
        if (!firstItem?.id?.videoId) return null;
        const best = await this.getVideoDetails(firstItem.id.videoId);
        if (!best) return null;
        
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await prisma.apiCache.upsert({
          where: { key: cacheKey },
          update: { data: JSON.stringify(best), expiresAt },
          create: { key: cacheKey, data: JSON.stringify(best), expiresAt },
        });
        
        return best;
      }

      const filtered = items.filter((item: any) => {
        const title = item.snippet?.title?.toLowerCase() || '';
        const channel = item.snippet?.channelTitle?.toLowerCase() || '';
        return !title.includes('playlist') && !title.includes('full album');
      });

      if (filtered.length === 0) return null;

      const firstItem = filtered[0];
      if (!firstItem?.id?.videoId) return null;
      const best = await this.getVideoDetails(firstItem.id.videoId);
      if (!best) return null;

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await prisma.apiCache.upsert({
        where: { key: cacheKey },
        update: { data: JSON.stringify(best), expiresAt },
        create: { key: cacheKey, data: JSON.stringify(best), expiresAt },
      });

      return best;
    } catch (error) {
      console.error('YouTube search error:', error);
      return null;
    }
  }

  private async getVideoDetails(videoId: string): Promise<{
    videoId: string;
    title: string;
    channelName: string;
    viewCount: number;
    duration: string;
  } | null> {
    try {
      const response = await this.youtube.videos.list({
        part: ['snippet', 'statistics', 'contentDetails'],
        id: [videoId],
      });

      const video = response.data.items?.[0];
      if (!video) return null;

      return {
        videoId: video.id || videoId,
        title: video.snippet?.title || '',
        channelName: video.snippet?.channelTitle || '',
        viewCount: parseInt(video.statistics?.viewCount || '0'),
        duration: video.contentDetails?.duration || '',
      };
    } catch (error) {
      console.error('YouTube video details error:', error);
      return null;
    }
  }

  async createPlaylist(title: string, description: string, accessToken: string): Promise<string | null> {
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      
      const response = await this.youtube.playlists.insert({
        part: ['snippet', 'status'],
        requestBody: {
          snippet: {
            title,
            description,
          },
          status: {
            privacyStatus: 'public',
          },
        },
      });

      return response.data.id || null;
    } catch (error) {
      console.error('YouTube create playlist error:', error);
      return null;
    }
  }

  async addToPlaylist(playlistId: string, videoId: string, accessToken: string): Promise<boolean> {
    try {
      this.oauth2Client.setCredentials({ access_token: accessToken });
      
      await this.youtube.playlistItems.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            playlistId,
            resourceId: {
              kind: 'youtube#video',
              videoId,
            },
          },
        },
      });

      return true;
    } catch (error) {
      console.error('YouTube add to playlist error:', error);
      return false;
    }
  }

  async searchAndSaveVideos(
    tracks: { id: string; artist: string; title: string; year?: number }[],
    onProgress?: (completed: number, total: number) => void
  ): Promise<void> {
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      try {
        const video = await this.searchVideos(track.artist, track.title, track.year);
        
        if (video) {
          await prisma.ytVideo.upsert({
            where: { trackId: track.id },
            update: {
              videoId: video.videoId,
              title: video.title,
              channelName: video.channelName,
              viewCount: video.viewCount,
              duration: video.duration,
            },
            create: {
              trackId: track.id,
              videoId: video.videoId,
              title: video.title,
              channelName: video.channelName,
              viewCount: video.viewCount,
              duration: video.duration,
            },
          });
        }
        
        onProgress?.(i + 1, tracks.length);
      } catch (error) {
        console.error(`Error searching video for ${track.title}:`, error);
      }
    }
  }
}

export const youtubeClient = new YouTubeClient();
