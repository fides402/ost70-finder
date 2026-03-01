'use client';

import { clsx } from 'clsx';
import type { TrackCandidate } from '@/types';

interface TrackListProps {
  tracks: TrackCandidate[];
  selectedTrackId?: string;
  onSelectTrack: (track: TrackCandidate) => void;
  onConfirmSeed: (track: TrackCandidate) => void;
}

export function TrackList({ tracks, selectedTrackId, onSelectTrack, onConfirmSeed }: TrackListProps) {
  if (tracks.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No tracks found. Try different search filters.
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[500px] overflow-y-auto">
      {tracks.map((track) => (
        <div
          key={track.id}
          className={clsx(
            'flex items-center gap-4 p-3 rounded-lg border transition-all cursor-pointer',
            selectedTrackId === track.id
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
          )}
          onClick={() => onSelectTrack(track)}
        >
          {track.coverImage && (
            <img
              src={track.coverImage}
              alt={track.releaseTitle}
              className="w-12 h-12 rounded object-cover"
            />
          )}
          <div className="flex-1 min-w-0">
            <h4 className="font-medium text-gray-900 truncate">{track.title}</h4>
            <p className="text-sm text-gray-600 truncate">{track.artist}</p>
            <p className="text-xs text-gray-500">
              {track.releaseTitle} • {track.year} • {track.duration}
            </p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onConfirmSeed(track);
            }}
            className={clsx(
              'px-4 py-2 rounded-lg font-medium text-sm transition-colors',
              selectedTrackId === track.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            )}
          >
            Select
          </button>
        </div>
      ))}
    </div>
  );
}
