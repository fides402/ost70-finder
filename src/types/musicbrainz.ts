export interface MusicBrainzRecording {
  id: string;
  title: string;
  length?: number;
  disambiguation?: string;
  releases?: {
    id: string;
    title: string;
    date?: string;
    country?: string;
    release_group?: {
      id: string;
      primary_type?: string;
    };
  }[];
  'artist-credit'?: {
    artist: {
      id: string;
      name: string;
      sort_name: string;
    };
  }[];
}

export interface MusicBrainzSearchResponse {
  created: string;
  count: number;
  offset: number;
  recordings: MusicBrainzRecording[];
}

export interface MbMatchResult {
  mbid: string;
  title: string;
  artist: string;
  score: number;
  year?: number;
}
