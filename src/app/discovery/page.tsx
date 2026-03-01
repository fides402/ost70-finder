'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { SearchFilters, type SearchFilters as SearchFiltersType } from '@/components/SearchFilters';
import { TrackList } from '@/components/TrackList';
import { ProfileSliders, type Profile } from '@/components/ProfileSliders';
import { ProgressTracker } from '@/components/ProgressTracker';
import type { TrackCandidate, ProcessingStatus } from '@/types';

type Mode = 'seed' | 'profile';

type StepStatus = 'pending' | 'active' | 'complete' | 'error';

interface Step {
  id: string;
  label: string;
  status: StepStatus;
  message?: string;
}

const initialSteps: Step[] = [
  { id: 'discogs', label: 'Discogs', status: 'pending' },
  { id: 'mb', label: 'MusicBrainz', status: 'pending' },
  { id: 'ab', label: 'AcousticBrainz', status: 'pending' },
  { id: 'similarity', label: 'Similarity', status: 'pending' },
  { id: 'youtube', label: 'YouTube', status: 'pending' },
];

export default function DiscoveryPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('seed');
  const [tracks, setTracks] = useState<TrackCandidate[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<TrackCandidate | null>(null);
  const [targetProfile, setTargetProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<ProcessingStatus>({
    stage: 'idle',
    progress: 0,
    message: '',
  });
  const [steps, setSteps] = useState(initialSteps);
  const [weights, setWeights] = useState({
    bpm: 0.25,
    energy: 0.25,
    danceability: 0.15,
    valence: 0.25,
    acousticness: 0.10,
  });
  const [allowPartial, setAllowPartial] = useState(false);

  const updateStep = (id: string, newStatus: StepStatus, message?: string) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, status: newStatus, message } : s));
  };

  const searchDiscogs = async (filters: SearchFiltersType) => {
    setIsLoading(true);
    setStatus({ stage: 'discogs', progress: 0, message: 'Searching Discogs...' });
    setSteps(initialSteps.map(s => ({ ...s, status: 'pending' })));
    updateStep('discogs', 'active');

    try {
      const response = await fetch('/api/discogs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(filters),
      });

      if (!response.ok) throw new Error('Discogs search failed');
      const { tracks: discogsTracks } = await response.json();
      
      setTracks(discogsTracks);
      updateStep('discogs', 'complete', `${discogsTracks.length} tracks`);
      setStatus({ stage: 'idle', progress: 0, message: '' });
    } catch (error) {
      console.error('Discogs error:', error);
      updateStep('discogs', 'error', error instanceof Error ? error.message : 'Error');
      setStatus(prev => ({ ...prev, error: error instanceof Error ? error.message : 'Unknown error' }));
    } finally {
      setIsLoading(false);
    }
  };

  const runPipeline = async () => {
    if (mode === 'seed' && !selectedTrack) {
      alert('Please select a seed track first');
      return;
    }
    if (mode === 'profile' && !targetProfile) {
      alert('Please set a target profile first');
      return;
    }

    setIsLoading(true);
    setStatus({ stage: 'musicbrainz', progress: 20, message: 'Matching to MusicBrainz...' });
    setSteps(initialSteps.map(s => ({ ...s, status: 'pending' })));
    updateStep('mb', 'active');

    try {
      const trackIds = tracks.map((t: TrackCandidate) => t.id);
      const mbResponse = await fetch('/api/musicbrainz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackIds }),
      });

      if (!mbResponse.ok) throw new Error('MusicBrainz matching failed');
      updateStep('mb', 'complete');

      setStatus({ stage: 'acousticbrainz', progress: 40, message: 'Fetching audio features...' });
      updateStep('ab', 'active');

      const abResponse = await fetch('/api/acousticbrainz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackIds }),
      });

      if (!abResponse.ok) throw new Error('AcousticBrainz fetch failed');
      updateStep('ab', 'complete');

      setStatus({ stage: 'similarity', progress: 60, message: 'Computing similarity...' });
      updateStep('similarity', 'active');

      let similarityPayload: any = { weights, allowPartial };
      if (mode === 'seed' && selectedTrack) {
        similarityPayload.seedTrackId = selectedTrack.id;
      } else if (mode === 'profile' && targetProfile) {
        similarityPayload.targetProfile = targetProfile;
      }

      const simResponse = await fetch('/api/similarity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(similarityPayload),
      });

      if (!simResponse.ok) throw new Error('Similarity computation failed');
      const { tracks: similarTracks } = await simResponse.json();
      updateStep('similarity', 'complete', `${similarTracks.length} tracks`);

      const trackIdsWithVideos = similarTracks.slice(0, 30).map((t: any) => t.trackId);
      if (trackIdsWithVideos.length === 0) {
        throw new Error('No tracks with features found');
      }

      setStatus({ stage: 'youtube', progress: 80, message: 'Searching YouTube videos...' });
      updateStep('youtube', 'active');

      const ytResponse = await fetch('/api/youtube/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackIds: trackIdsWithVideos }),
      });

      if (!ytResponse.ok) throw new Error('YouTube search failed');
      const { videos } = await ytResponse.json();
      updateStep('youtube', 'complete');

      const resultsToStore = {
        tracks: similarTracks,
        seed: mode === 'seed' ? selectedTrack : targetProfile,
        mode,
        filters: {},
      };
      
      sessionStorage.setItem('ost70_results', JSON.stringify(resultsToStore));

      setStatus({ stage: 'complete', progress: 100, message: 'Complete!' });
      router.push('/results');

    } catch (error) {
      console.error('Pipeline error:', error);
      const errorStep = status.stage === 'musicbrainz' ? 'mb' : 
                        status.stage === 'acousticbrainz' ? 'ab' :
                        status.stage === 'similarity' ? 'similarity' : 'youtube';
      updateStep(errorStep, 'error', error instanceof Error ? error.message : 'Error');
      setStatus(prev => ({ ...prev, error: error instanceof Error ? error.message : 'Unknown error' }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = useCallback((filters: SearchFiltersType) => {
    searchDiscogs(filters);
  }, []);

  const handleFindSimilar = useCallback(() => {
    runPipeline();
  }, [mode, selectedTrack, targetProfile, tracks, weights, allowPartial]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-gray-900">OST70 Finder</h1>
          <p className="text-gray-600">Discover similar tracks and create YouTube playlists</p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setMode('seed')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                mode === 'seed' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Seed Track Mode
            </button>
            <button
              onClick={() => setMode('profile')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                mode === 'profile' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Profile Mode
            </button>
          </div>

          <SearchFilters onSearch={handleSearch} isLoading={isLoading} />

          {status.stage !== 'idle' && status.stage !== 'complete' && (
            <div className="mt-6">
              <ProgressTracker steps={steps} />
            </div>
          )}
        </div>

        {mode === 'seed' && tracks.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Select a Seed Track ({tracks.length} found)</h2>
            <TrackList
              tracks={tracks}
              selectedTrackId={selectedTrack?.id}
              onSelectTrack={setSelectedTrack}
              onConfirmSeed={(track) => {
                setSelectedTrack(track);
              }}
            />
            {selectedTrack && (
              <button
                onClick={handleFindSimilar}
                disabled={isLoading}
                className="mt-4 w-full py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isLoading ? 'Processing...' : 'Find Similar Tracks'}
              </button>
            )}
          </div>
        )}

        {mode === 'profile' && (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Set Target Profile</h2>
            <ProfileSliders onProfileChange={setTargetProfile} />
            <button
              onClick={handleFindSimilar}
              disabled={isLoading || !targetProfile}
              className="mt-4 w-full py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? 'Processing...' : 'Find Similar Tracks'}
            </button>
          </div>
        )}

        {tracks.length > 0 && mode === 'seed' && (
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              Found {tracks.length} tracks. Select a seed track to find similar ones.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
