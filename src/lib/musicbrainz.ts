import axios, { AxiosInstance } from 'axios';
import { PrismaClient } from '@/generated/prisma';
import type { MusicBrainzSearchResponse, MbMatchResult } from '@/types/musicbrainz';

const prisma = new PrismaClient();

class MusicBrainzClient {
  private client: AxiosInstance;
  private baseUrl = 'https://musicbrainz.org/ws/2';
  private rateLimitDelay = 1100;
  private lastRequest = 0;

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'User-Agent': process.env.MUSICBRAINZ_USERAGENT || 'OST70Finder/1.0 (contact@example.com)',
        'Accept': 'application/json',
      },
    });
  }

  private async throttledRequest<T>(request: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequest;
    if (timeSinceLastRequest < this.rateLimitDelay) {
      await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay - timeSinceLastRequest));
    }
    this.lastRequest = Date.now();
    return request();
  }

  normalizeArtistName(name: string): string {
    return name
      .toLowerCase()
      .replace(/\s*\(.*?\)\s*/g, '')
      .replace(/\s*\[.*?\]\s*/g, '')
      .replace(/various\s*artists?/gi, '')
      .replace(/v\.?a\.?/gi, '')
      .trim();
  }

  async searchRecording(artist: string, title: string, year?: number): Promise<MbMatchResult | null> {
    const cacheKey = `mb_${this.normalizeArtistName(artist)}_${title.toLowerCase()}_${year || 'any'}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      const data = JSON.parse(cached.data);
      return data.result;
    }

    return this.throttledRequest(async () => {
      const query = `recording:"${title}" AND artist:"${artist}"`;
      const params = new URLSearchParams({
        query,
        fmt: 'json',
        limit: '10',
      });

      if (year) {
        params.set('query', `recording:"${title}" AND artist:"${artist}" AND date:${year}`);
      }

      try {
        const response = await this.client.get<MusicBrainzSearchResponse>(
          `/recording/?${params.toString()}`
        );

        const recordings = response.data.recordings;
        if (!recordings || recordings.length === 0) {
          const altParams = new URLSearchParams({
            query: `recording:"${title}"`,
            fmt: 'json',
            limit: '20',
          });
          const altResponse = await this.client.get<MusicBrainzSearchResponse>(
            `/recording/?${altParams.toString()}`
          );
          const filtered = (altResponse.data.recordings || []).filter(r => {
            const recArtist = r['artist-credit']?.[0]?.artist?.name || '';
            return this.normalizeArtistName(recArtist) === this.normalizeArtistName(artist);
          });
          
          if (filtered.length === 0) return null;
          
          const best = filtered[0];
          return {
            mbid: best.id,
            title: best.title,
            artist: best['artist-credit']?.[0]?.artist?.name || artist,
            score: 50,
            year: best.releases?.[0]?.date ? parseInt(best.releases[0].date.substring(0, 4)) : undefined,
          };
        }

        const best = recordings[0];
        const mbResult: MbMatchResult = {
          mbid: best.id,
          title: best.title,
          artist: best['artist-credit']?.[0]?.artist?.name || artist,
          score: Math.round((best.releases?.length || 0) * 10 + 50),
          year: best.releases?.[0]?.date ? parseInt(best.releases[0].date.substring(0, 4)) : undefined,
        };

        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await prisma.apiCache.upsert({
          where: { key: cacheKey },
          update: { data: JSON.stringify({ result: mbResult }), expiresAt },
          create: { key: cacheKey, data: JSON.stringify({ result: mbResult }), expiresAt },
        });

        return mbResult;
      } catch (error) {
        console.error('MusicBrainz search error:', error);
        return null;
      }
    });
  }

  async matchTracks(tracks: { id: string; artist: string; title: string; year?: number }[]): Promise<Map<string, string>> {
    const results = new Map<string, string>();

    for (const track of tracks) {
      try {
        const mbResult = await this.searchRecording(track.artist, track.title, track.year);
        if (mbResult) {
          await prisma.mbMatch.upsert({
            where: { trackId: track.id },
            update: {
              mbid: mbResult.mbid,
              score: mbResult.score,
              year: mbResult.year,
            },
            create: {
              trackId: track.id,
              mbid: mbResult.mbid,
              score: mbResult.score,
              year: mbResult.year,
            },
          });
          results.set(track.id, mbResult.mbid);
        }
      } catch (error) {
        console.error(`Error matching track ${track.title}:`, error);
      }
    }

    return results;
  }
}

export const musicBrainzClient = new MusicBrainzClient();
