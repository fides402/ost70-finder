'use client';

import { useState, useEffect } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import type { SimilarTrack } from '@/types';

interface ResultsData {
  tracks: SimilarTrack[];
  seed: any;
  mode: 'seed' | 'profile';
}

export default function ResultsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [results, setResults] = useState<ResultsData | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<SimilarTrack | null>(null);
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [playlistUrl, setPlaylistUrl] = useState<string | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem('ost70_results');
    if (!stored) {
      router.push('/discovery');
      return;
    }
    setResults(JSON.parse(stored));
  }, [router]);

  const createPlaylist = async () => {
    if (!session?.accessToken) {
      signIn('google');
      return;
    }

    setIsCreatingPlaylist(true);
    try {
      const trackIds = results?.tracks.slice(0, 30).map(t => t.trackId) || [];
      const seedTitle = results?.mode === 'seed' ? results.seed?.title : 'Profile';

      const response = await fetch('/api/youtube/playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'OST70 Finder',
          description: 'Created by OST70 Finder',
          trackIds,
          seedTitle,
          accessToken: session.accessToken,
        }),
      });

      if (!response.ok) throw new Error('Failed to create playlist');
      const data = await response.json();
      setPlaylistUrl(data.playlistUrl);
    } catch (error) {
      console.error('Playlist creation error:', error);
    } finally {
      setIsCreatingPlaylist(false);
    }
  };

  if (!results) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const { tracks, seed, mode } = results;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Results</h1>
            <p className="text-gray-600">
              {mode === 'seed' 
                ? `Similar to "${seed?.title}" by ${seed?.artist}`
                : 'Similar to target profile'}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => router.push('/discovery')}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              New Search
            </button>
            <button
              onClick={createPlaylist}
              disabled={isCreatingPlaylist}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {isCreatingPlaylist ? 'Creating...' : 'Create YouTube Playlist'}
            </button>
          </div>
        </div>
      </header>

      {playlistUrl && (
        <div className="max-w-6xl mx-auto px-4 py-4">
          <a
            href={playlistUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-800 rounded-lg hover:bg-green-200"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
            </svg>
            Open Playlist
          </a>
        </div>
      )}

      {!session && (
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-800">
              Sign in with Google to create a YouTube playlist
            </p>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="font-semibold text-gray-900">{tracks.length} Similar Tracks</h2>
            {tracks.map((track, index) => (
              <div
                key={track.trackId}
                className={clsx(
                  'flex items-center gap-4 p-4 bg-white rounded-lg border cursor-pointer transition-all',
                  selectedTrack?.trackId === track.trackId
                    ? 'border-blue-500 shadow-md'
                    : 'border-gray-200 hover:border-gray-300'
                )}
                onClick={() => setSelectedTrack(track)}
              >
                <span className="text-lg font-bold text-gray-400 w-8">#{index + 1}</span>
                {track.coverImage && (
                  <img
                    src={track.coverImage}
                    alt={track.releaseTitle}
                    className="w-16 h-16 rounded object-cover"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">{track.title}</h3>
                  <p className="text-sm text-gray-600 truncate">{track.artist}</p>
                  <p className="text-xs text-gray-500">
                    {track.releaseTitle} • {track.year}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {track.reasons.map((reason, i) => (
                      <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-blue-600">
                    {(track.similarity * 100).toFixed(0)}%
                  </div>
                  {track.videoId && (
                    <a
                      href={`https://www.youtube.com/watch?v=${track.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-600 hover:text-red-700"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
                      </svg>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Similarity Score</h3>
              {selectedTrack ? (
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Match</span>
                    <span className="font-bold text-blue-600">
                      {(selectedTrack.similarity * 100).toFixed(1)}%
                    </span>
                  </div>
                  {selectedTrack.features && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-600">BPM</span>
                        <span>{selectedTrack.features.bpm.toFixed(0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Energy</span>
                        <span>{(selectedTrack.features.energy * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Danceability</span>
                        <span>{(selectedTrack.features.danceability * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Valence</span>
                        <span>{(selectedTrack.features.valence * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Acousticness</span>
                        <span>{(selectedTrack.features.acousticness * 100).toFixed(0)}%</span>
                      </div>
                    </>
                  )}
                  {selectedTrack.videoId && (
                    <a
                      href={`https://www.youtube.com/watch?v=${selectedTrack.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block mt-4 text-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      Watch on YouTube
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">Select a track to see details</p>
              )}
            </div>

            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Why These Are Similar</h3>
              {selectedTrack ? (
                <ul className="space-y-1">
                  {selectedTrack.reasons.map((reason, i) => (
                    <li key={i} className="text-sm text-gray-600">• {reason}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 text-sm">Select a track to see explanations</p>
              )}
            </div>

            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-semibold mb-2">View JSON</h3>
              {selectedTrack ? (
                <pre className="text-xs bg-gray-50 p-2 rounded overflow-x-auto max-h-64">
                  {JSON.stringify(selectedTrack, null, 2)}
                </pre>
              ) : (
                <p className="text-gray-500 text-sm">Select a track to view JSON</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
