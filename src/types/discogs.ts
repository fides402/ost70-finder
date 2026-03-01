export interface DiscogsSearchParams {
  q?: string;
  type?: 'release' | 'master' | 'artist';
  genre?: string;
  style?: string;
  country?: string;
  year?: string;
  label?: string;
  format?: string;
  page?: number;
  per_page?: number;
}

export interface DiscogsRelease {
  id: number;
  title: string;
  year: number;
  country: string;
  genre: string[];
  style: string[];
  label: string[];
  cover_image: string;
  thumb: string;
  master_id: number | null;
  master_url: string | null;
  resource_url: string;
  tracklist?: DiscogsTrack[];
}

export interface DiscogsTrack {
  position: string;
  title: string;
  duration: string;
  artists?: { name: string }[];
}

export interface DiscogsReleaseDetail extends DiscogsRelease {
  tracklist: DiscogsTrack[];
}

export interface TrackCandidate {
  id: string;
  releaseId: string;
  releaseTitle: string;
  artist: string;
  title: string;
  position: string;
  duration: string;
  year: number;
  label: string;
  genre: string;
  style: string;
  coverImage: string;
}
