import axios, { AxiosInstance } from 'axios';
import { PrismaClient } from '@/generated/prisma';
import type { DiscogsSearchParams, DiscogsRelease, DiscogsReleaseDetail, TrackCandidate } from '@/types';

const prisma = new PrismaClient();

class DiscogsClient {
  private client: AxiosInstance;
  private baseUrl = 'https://api.discogs.com';
  private rateLimitDelay = 1100;
  private lastRequest = 0;

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'User-Agent': 'OST70Finder/1.0',
        'Authorization': `Discogs token=${process.env.DISCOGS_TOKEN}`,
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

  private getToken(): string {
    const token = process.env.DISCOGS_TOKEN;
    if (!token) throw new Error('DISCOGS_TOKEN not configured');
    return token;
  }

  async searchReleases(params: DiscogsSearchParams): Promise<DiscogsRelease[]> {
    const { DISCOGS_TOKEN } = process.env;
    if (!DISCOGS_TOKEN) throw new Error('DISCOGS_TOKEN not configured');

    const cacheKey = `discogs_search_${JSON.stringify(params)}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.data);
    }

    return this.throttledRequest(async () => {
      const queryParams = new URLSearchParams();
      queryParams.set('type', params.type || 'release');
      
      if (params.q) queryParams.set('q', params.q);
      if (params.genre) queryParams.set('genre', params.genre);
      if (params.style) queryParams.set('style', params.style);
      if (params.country) queryParams.set('country', params.country);
      if (params.year) queryParams.set('year', params.year);
      if (params.label) queryParams.set('label', params.label);
      if (params.format) queryParams.set('format', params.format);
      queryParams.set('page', String(params.page || 1));
      queryParams.set('per_page', String(params.per_page || 50));

      const response = await this.client.get<{ results: DiscogsRelease[] }>(
        `/database/search?${queryParams.toString()}`
      );

      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await prisma.apiCache.upsert({
        where: { key: cacheKey },
        update: { data: JSON.stringify(response.data.results), expiresAt },
        create: { key: cacheKey, data: JSON.stringify(response.data.results), expiresAt },
      });

      return response.data.results;
    });
  }

  async getReleaseDetails(releaseId: number): Promise<DiscogsReleaseDetail> {
    const { DISCOGS_TOKEN } = process.env;
    if (!DISCOGS_TOKEN) throw new Error('DISCOGS_TOKEN not configured');

    const cacheKey = `discogs_release_${releaseId}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.data);
    }

    return this.throttledRequest(async () => {
      const response = await this.client.get<DiscogsReleaseDetail>(
        `/releases/${releaseId}?token=${DISCOGS_TOKEN}`
      );

      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await prisma.apiCache.upsert({
        where: { key: cacheKey },
        update: { data: JSON.stringify(response.data), expiresAt },
        create: { key: cacheKey, data: JSON.stringify(response.data), expiresAt },
      });

      return response.data;
    });
  }

  async fetchTrackCandidates(filters: {
    genre?: string;
    style?: string;
    country?: string;
    yearFrom?: number;
    yearTo?: number;
    label?: string;
    query?: string;
  }): Promise<TrackCandidate[]> {
    const tracks: TrackCandidate[] = [];
    const yearRange = filters.yearFrom && filters.yearTo 
      ? `${filters.yearFrom}-${filters.yearTo}` 
      : filters.yearFrom 
        ? `${filters.yearFrom}-${filters.yearFrom + 9}`
        : undefined;

    const searchResults = await this.searchReleases({
      q: filters.query,
      type: 'release',
      genre: filters.genre,
      style: filters.style,
      country: filters.country,
      year: yearRange,
      label: filters.label,
      per_page: 50,
    });

    for (const release of searchResults.slice(0, 20)) {
      try {
        const details = await this.getReleaseDetails(release.id);
        
        let releaseEntity = await prisma.release.findUnique({
          where: { discogsId: String(release.id) },
        });

        if (!releaseEntity) {
          releaseEntity = await prisma.release.create({
            data: {
              discogsId: String(release.id),
              title: release.title,
              year: release.year,
              country: release.country,
              genre: release.genre?.[0],
              style: release.style?.[0],
              label: release.label?.[0],
              coverImage: release.cover_image,
              masterId: release.master_id?.toString(),
            },
          });
        }

        for (const track of details.tracklist || []) {
          const artist = track.artists?.[0]?.name || details.title.split(' - ')[0] || 'Unknown';
          const title = track.title;

          let trackEntity = await prisma.track.findFirst({
            where: {
              releaseId: releaseEntity.id,
              title,
              artist,
            },
          });

          if (!trackEntity) {
            trackEntity = await prisma.track.create({
              data: {
                releaseId: releaseEntity.id,
                title,
                artist,
                discogsPosition: track.position,
                duration: track.duration,
              },
            });
          }

          tracks.push({
            id: trackEntity.id,
            releaseId: releaseEntity.id,
            releaseTitle: releaseEntity.title,
            artist,
            title,
            position: track.position,
            duration: track.duration,
            year: releaseEntity.year || 0,
            label: releaseEntity.label || '',
            genre: releaseEntity.genre || '',
            style: releaseEntity.style || '',
            coverImage: releaseEntity.coverImage || '',
          });
        }
      } catch (error) {
        console.error(`Error fetching release ${release.id}:`, error);
      }
    }

    return tracks;
  }
}

export const discogsClient = new DiscogsClient();
