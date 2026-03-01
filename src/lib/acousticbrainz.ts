import axios from 'axios';
import { PrismaClient } from '@/generated/prisma';
import type { AbFeatures, AbHighLevel, AbLowLevel } from '@/types/acousticbrainz';

const prisma = new PrismaClient();

class AcousticBrainzClient {
  private highLevelUrl = 'https://acousticbrainz.org/api/v1/high-level';
  private lowLevelUrl = 'https://acousticbrainz.org/api/v1/low-level';

  private parseHighLevel(data: AbHighLevel): Partial<AbFeatures> {
    const hl = data.highlevel;
    const rhythm = data.rhythm;
    const low = data.lowlevel;

    return {
      bpm: rhythm.bpm || null,
      tempoConfidence: null,
      moodAggressive: hl.mood_aggressive?.probability || null,
      moodHappy: hl.mood_happy?.probability || null,
      moodSad: hl.mood_sad?.probability || null,
      moodRelaxed: hl.mood_relaxed?.probability || null,
      moodParty: hl.mood_party?.probability || null,
      moodElectronic: hl.mood_electronic?.probability || null,
      moodAcoustic: hl.mood_acoustic?.probability || null,
      moodInstrumental: hl.mood_instrumental?.probability || null,
      hasHighLevel: true,
    };
  }

  private parseLowLevel(data: AbLowLevel): Partial<AbFeatures> {
    const low = data.lowlevel as any;
    const rhythm = data.rhythm as any;

    const avgLoudness = low.average_loudness || 0;
    const loudnessNorm = Math.min(1, Math.max(0, (avgLoudness + 60) / 60));
    
    const spectralFlux = low.spectral_flux?.[0] || 0;
    const fluxNorm = Math.min(1, spectralFlux / 10);
    
    const dynamicComplexity = low.dynamic_complexity || 0;
    const dcNorm = Math.min(1, dynamicComplexity / 10);

    const energy = (loudnessNorm * 0.5 + fluxNorm * 0.3 + dcNorm * 0.2);

    const beatStrength = rhythm.beat_intensity || 0;
    const beatStrengthNorm = Math.min(1, beatStrength / 10);
    
    const onsetRate = rhythm.onset_rate || 0;
    const onsetNorm = Math.min(1, onsetRate / 20);
    
    const danceability = (beatStrengthNorm * 0.5 + onsetNorm * 0.3 + (rhythm.bpm ? Math.min(1, Math.abs(rhythm.bpm - 120) / 60) : 0) * 0.2);

    const spectralCentroid = low.spectral_centroid?.[0] || 0;
    const scNorm = Math.min(1, spectralCentroid / 10000);
    
    const acousticness = (1 - scNorm) * 0.4 + (1 - loudnessNorm) * 0.3 + (1 - fluxNorm) * 0.3;

    const valence = (high: number, low: number) => {
      const mood = (high || 0) - (low || 0);
      return Math.max(0, Math.min(1, 0.5 + mood * 0.5));
    };

    return {
      bpm: rhythm.bpm || null,
      loudness: avgLoudness,
      dynamicComplexity: dynamicComplexity,
      spectralFlux: spectralFlux,
      spectralCentroid: spectralCentroid,
      beatStrength: beatStrength,
      onsetRate: onsetRate,
      energy,
      danceability,
      acousticness,
      hasLowLevel: true,
    };
  }

  async getHighLevel(mbid: string): Promise<Partial<AbFeatures> | null> {
    const cacheKey = `ab_high_${mbid}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.data);
    }

    try {
      const response = await axios.get<Record<string, AbHighLevel>>(
        `${this.highLevelUrl}?recording_ids=${mbid}`
      );
      
      const data = response.data[mbid];
      if (!data) return null;

      const features = this.parseHighLevel(data);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await prisma.apiCache.upsert({
        where: { key: cacheKey },
        update: { data: JSON.stringify(features), expiresAt },
        create: { key: cacheKey, data: JSON.stringify(features), expiresAt },
      });

      return features;
    } catch (error) {
      console.error(`AcousticBrainz high-level error for ${mbid}:`, error);
      return null;
    }
  }

  async getLowLevel(mbid: string): Promise<Partial<AbFeatures> | null> {
    const cacheKey = `ab_low_${mbid}`;
    const cached = await prisma.apiCache.findUnique({ where: { key: cacheKey } });
    if (cached && cached.expiresAt > new Date()) {
      return JSON.parse(cached.data);
    }

    try {
      const response = await axios.get<Record<string, AbLowLevel>>(
        `${this.lowLevelUrl}?recording_ids=${mbid}`
      );
      
      const data = response.data[mbid];
      if (!data) return null;

      const features = this.parseLowLevel(data);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await prisma.apiCache.upsert({
        where: { key: cacheKey },
        update: { data: JSON.stringify(features), expiresAt },
        create: { key: cacheKey, data: JSON.stringify(features), expiresAt },
      });

      return features;
    } catch (error) {
      console.error(`AcousticBrainz low-level error for ${mbid}:`, error);
      return null;
    }
  }

  async getAllFeatures(mbid: string): Promise<AbFeatures | null> {
    const [highLevel, lowLevel] = await Promise.all([
      this.getHighLevel(mbid),
      this.getLowLevel(mbid),
    ]);

    if (!highLevel && !lowLevel) return null;

    const combined: AbFeatures = {
      bpm: highLevel?.bpm ?? lowLevel?.bpm ?? null,
      tempoConfidence: highLevel?.tempoConfidence ?? null,
      moodAggressive: highLevel?.moodAggressive ?? null,
      moodHappy: highLevel?.moodHappy ?? null,
      moodSad: highLevel?.moodSad ?? null,
      moodRelaxed: highLevel?.moodRelaxed ?? null,
      moodParty: highLevel?.moodParty ?? null,
      moodElectronic: highLevel?.moodElectronic ?? null,
      moodAcoustic: highLevel?.moodAcoustic ?? null,
      moodInstrumental: highLevel?.moodInstrumental ?? null,
      danceability: lowLevel?.danceability ?? null,
      energy: lowLevel?.energy ?? null,
      acousticness: lowLevel?.acousticness ?? null,
      valence: null,
      loudness: lowLevel?.loudness ?? null,
      dynamicComplexity: lowLevel?.dynamicComplexity ?? null,
      spectralFlux: lowLevel?.spectralFlux ?? null,
      spectralCentroid: lowLevel?.spectralCentroid ?? null,
      beatStrength: lowLevel?.beatStrength ?? null,
      onsetRate: lowLevel?.onsetRate ?? null,
      hasHighLevel: highLevel?.hasHighLevel ?? false,
      hasLowLevel: lowLevel?.hasLowLevel ?? false,
    };

    if (highLevel && highLevel.moodHappy != null && highLevel.moodSad != null) {
      const happy = highLevel.moodHappy ?? 0;
      const sad = highLevel.moodSad ?? 0;
      combined.valence = happy - sad + 0.5;
      combined.valence = Math.max(0, Math.min(1, combined.valence));
    }

    return combined;
  }

  async fetchFeaturesForTracks(tracks: { id: string; mbid: string }[]): Promise<void> {
    for (const track of tracks) {
      try {
        const features = await this.getAllFeatures(track.mbid);
        if (features) {
          await prisma.abFeatures.upsert({
            where: { trackId: track.id },
            update: features,
            create: { trackId: track.id, ...features },
          });
        }
      } catch (error) {
        console.error(`Error fetching features for track ${track.id}:`, error);
      }
    }
  }
}

export const acousticBrainzClient = new AcousticBrainzClient();
