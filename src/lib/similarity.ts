import type { NormalizedFeatures, FeatureVector, SimilarTrack, Weights, DEFAULT_WEIGHTS } from '@/types/similarity';
import type { AbFeatures } from '@/types/acousticbrainz';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

const BPM_RANGE = { min: 60, max: 200 };

function normalizeBpm(bpm: number | null): number | null {
  if (bpm === null) return null;
  return Math.max(0, Math.min(1, (bpm - BPM_RANGE.min) / (BPM_RANGE.max - BPM_RANGE.min)));
}

function normalizeValue(value: number | null): number | null {
  if (value === null) return null;
  return Math.max(0, Math.min(1, value));
}

export function normalizeFeatures(features: AbFeatures | null): NormalizedFeatures | null {
  if (!features) return null;

  return {
    bpm: features.bpm || 0,
    energy: features.energy || 0,
    danceability: features.danceability || 0,
    valence: features.valence || 0,
    acousticness: features.acousticness || 0,
    bpmNorm: normalizeBpm(features.bpm) ?? 0.5,
    energyNorm: normalizeValue(features.energy) ?? 0.5,
    danceabilityNorm: normalizeValue(features.danceability) ?? 0.5,
    valenceNorm: normalizeValue(features.valence) ?? 0.5,
    acousticnessNorm: normalizeValue(features.acousticness) ?? 0.5,
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  
  if (magA === 0 || magB === 0) return 0;
  return dotProduct / (magA * magB);
}

function weightedEuclidean(a: number[], b: number[], weights: number[]): number {
  const sum = a.reduce((total, val, i) => {
    return total + weights[i] * Math.pow(val - b[i], 2);
  }, 0);
  return Math.sqrt(sum);
}

function computeSimilarity(
  seed: NormalizedFeatures,
  target: NormalizedFeatures,
  weights: Weights
): number {
  const seedVector = [
    seed.bpmNorm ?? 0.5,
    seed.energyNorm ?? 0.5,
    seed.danceabilityNorm ?? 0.5,
    seed.valenceNorm ?? 0.5,
    seed.acousticnessNorm ?? 0.5,
  ];
  
  const targetVector = [
    target.bpmNorm ?? 0.5,
    target.energyNorm ?? 0.5,
    target.danceabilityNorm ?? 0.5,
    target.valenceNorm ?? 0.5,
    target.acousticnessNorm ?? 0.5,
  ];
  
  const weightVector = [
    weights.bpm,
    weights.energy,
    weights.danceability,
    weights.valence,
    weights.acousticness,
  ];

  const cosine = cosineSimilarity(seedVector, targetVector);
  const euclidean = weightedEuclidean(seedVector, targetVector, weightVector);
  
  return (cosine * 0.7) + ((1 - euclidean) * 0.3);
}

function generateReasons(seed: NormalizedFeatures, target: NormalizedFeatures): string[] {
  const reasons: string[] = [];

  if (seed.bpmNorm !== null && target.bpmNorm !== null) {
    const bpmDiff = Math.abs(seed.bpm - target.bpm);
    if (bpmDiff <= 3) reasons.push(`BPM ±${Math.round(bpmDiff)}`);
    else if (bpmDiff <= 10) reasons.push(`BPM diff ${Math.round(bpmDiff)}`);
  }

  if (seed.energyNorm !== null && target.energyNorm !== null) {
    const energyDiff = Math.abs(seed.energyNorm - target.energyNorm);
    if (energyDiff <= 0.1) reasons.push(`energy similar (${energyDiff.toFixed(2)})`);
    else if (energyDiff <= 0.2) reasons.push(`energy close (${energyDiff.toFixed(2)})`);
  }

  if (seed.danceabilityNorm !== null && target.danceabilityNorm !== null) {
    const danceDiff = Math.abs(seed.danceabilityNorm - target.danceabilityNorm);
    if (danceDiff <= 0.15) reasons.push(`danceability match`);
  }

  if (seed.valenceNorm !== null && target.valenceNorm !== null) {
    const valenceDiff = seed.valenceNorm - target.valenceNorm;
    if (Math.abs(valenceDiff) <= 0.1) {
      reasons.push(valenceDiff > 0 ? 'same mood cluster' : 'similar mood');
    }
  }

  if (seed.acousticnessNorm !== null && target.acousticnessNorm !== null) {
    const acousticDiff = Math.abs(seed.acousticnessNorm - target.acousticnessNorm);
    if (acousticDiff <= 0.2) reasons.push(`acousticness similar`);
  }

  if (reasons.length === 0) {
    reasons.push('feature match');
  }

  return reasons;
}

export async function findSimilarTracks(
  seedTrackId: string,
  weights: Weights = { bpm: 0.25, energy: 0.25, danceability: 0.15, valence: 0.25, acousticness: 0.10 },
  allowPartial: boolean = false
): Promise<SimilarTrack[]> {
  const seedTrack = await prisma.track.findUnique({
    where: { id: seedTrackId },
    include: {
      release: true,
      abFeatures: true,
      mbMatch: true,
      ytVideo: true,
    },
  });

  if (!seedTrack) {
    throw new Error('Seed track not found');
  }

  const seedFeatures = normalizeFeatures(seedTrack.abFeatures as unknown as AbFeatures | null);

  if (!seedFeatures) {
    throw new Error('Seed track has no audio features');
  }

  const allTracks = await prisma.track.findMany({
    where: {
      id: { not: seedTrackId },
    },
    include: {
      release: true,
      abFeatures: true,
      mbMatch: true,
      ytVideo: true,
    },
  });

  const tracksWithFeatures = allTracks.filter(track => {
    const features = normalizeFeatures(track.abFeatures as unknown as AbFeatures | null);
    if (!features) return false;
    
    if (!allowPartial) {
      const hasBpm = features.bpmNorm !== null;
      const hasEnergy = features.energyNorm !== null;
      return hasBpm && hasEnergy;
    }
    
    return true;
  });

  const similarities: SimilarTrack[] = [];

  for (const track of tracksWithFeatures) {
    const features = normalizeFeatures(track.abFeatures as unknown as AbFeatures | null);
    if (!features) continue;

    const similarity = computeSimilarity(seedFeatures, features, weights);
    const reasons = generateReasons(seedFeatures, features);

    similarities.push({
      trackId: track.id,
      releaseId: track.releaseId,
      releaseTitle: track.release.title,
      artist: track.artist,
      title: track.title,
      year: track.release.year || 0,
      label: track.release.label || '',
      coverImage: track.release.coverImage || '',
      duration: track.duration || '',
      features,
      similarity,
      reasons,
      mbid: track.mbMatch?.mbid || null,
      videoId: track.ytVideo?.videoId || null,
      videoTitle: track.ytVideo?.title || null,
    });
  }

  similarities.sort((a, b) => b.similarity - a.similarity);

  return similarities.slice(0, 30);
}

export async function findSimilarToProfile(
  targetProfile: { bpm: number; energy: number; danceability: number; valence: number; acousticness: number },
  weights: Weights = { bpm: 0.25, energy: 0.25, danceability: 0.15, valence: 0.25, acousticness: 0.10 },
  allowPartial: boolean = false
): Promise<SimilarTrack[]> {
  const seedFeatures: NormalizedFeatures = {
    bpm: targetProfile.bpm,
    energy: targetProfile.energy,
    danceability: targetProfile.danceability,
    valence: targetProfile.valence,
    acousticness: targetProfile.acousticness,
    bpmNorm: normalizeBpm(targetProfile.bpm) ?? 0.5,
    energyNorm: normalizeValue(targetProfile.energy) ?? 0.5,
    danceabilityNorm: normalizeValue(targetProfile.danceability) ?? 0.5,
    valenceNorm: normalizeValue(targetProfile.valence) ?? 0.5,
    acousticnessNorm: normalizeValue(targetProfile.acousticness) ?? 0.5,
  };

  const allTracks = await prisma.track.findMany({
    include: {
      release: true,
      abFeatures: true,
      mbMatch: true,
      ytVideo: true,
    },
  });

  const tracksWithFeatures = allTracks.filter(track => {
    const features = normalizeFeatures(track.abFeatures as unknown as AbFeatures | null);
    if (!features) return false;
    
    if (!allowPartial) {
      const hasBpm = features.bpmNorm !== null;
      const hasEnergy = features.energyNorm !== null;
      return hasBpm && hasEnergy;
    }
    
    return true;
  });

  const similarities: SimilarTrack[] = [];

  for (const track of tracksWithFeatures) {
    const features = normalizeFeatures(track.abFeatures as unknown as AbFeatures | null);
    if (!features) continue;

    const similarity = computeSimilarity(seedFeatures, features, weights);
    const reasons = generateReasons(seedFeatures, features);

    similarities.push({
      trackId: track.id,
      releaseId: track.releaseId,
      releaseTitle: track.release.title,
      artist: track.artist,
      title: track.title,
      year: track.release.year || 0,
      label: track.release.label || '',
      coverImage: track.release.coverImage || '',
      duration: track.duration || '',
      features,
      similarity,
      reasons,
      mbid: track.mbMatch?.mbid || null,
      videoId: track.ytVideo?.videoId || null,
      videoTitle: track.ytVideo?.title || null,
    });
  }

  similarities.sort((a, b) => b.similarity - a.similarity);

  return similarities.slice(0, 30);
}
