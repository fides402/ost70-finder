export * from './discogs';
export * from './musicbrainz';
export * from './acousticbrainz';
export * from './similarity';

export interface SearchFilters {
  query: string;
  genre?: string;
  style?: string;
  country?: string;
  yearFrom?: number;
  yearTo?: number;
  label?: string;
}

export interface ProcessingStatus {
  stage: 'idle' | 'discogs' | 'musicbrainz' | 'acousticbrainz' | 'similarity' | 'youtube' | 'complete';
  progress: number;
  message: string;
  error?: string;
}
