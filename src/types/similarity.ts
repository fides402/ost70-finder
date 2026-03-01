export interface FeatureVector {
  bpm: number;
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
}

export interface NormalizedFeatures extends FeatureVector {
  bpmNorm: number;
  energyNorm: number;
  danceabilityNorm: number;
  valenceNorm: number;
  acousticnessNorm: number;
}

export interface SimilarTrack {
  trackId: string;
  releaseId: string;
  releaseTitle: string;
  artist: string;
  title: string;
  year: number;
  label: string;
  coverImage: string;
  duration: string;
  features: NormalizedFeatures | null;
  similarity: number;
  reasons: string[];
  mbid: string | null;
  videoId: string | null;
  videoTitle: string | null;
}

export interface TargetProfile {
  bpm: number;
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
}

export interface Weights {
  bpm: number;
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
}

export const DEFAULT_WEIGHTS: Weights = {
  bpm: 0.25,
  energy: 0.25,
  danceability: 0.15,
  valence: 0.25,
  acousticness: 0.10,
};
