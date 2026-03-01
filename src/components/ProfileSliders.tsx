'use client';

import { useState } from 'react';

interface ProfileSlidersProps {
  onProfileChange: (profile: Profile) => void;
}

export interface Profile {
  bpm: number;
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
}

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01 }: SliderProps) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        <span className="text-sm text-gray-500">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
      />
    </div>
  );
}

export function ProfileSliders({ onProfileChange }: ProfileSlidersProps) {
  const [profile, setProfile] = useState<Profile>({
    bpm: 120,
    energy: 0.5,
    danceability: 0.5,
    valence: 0.5,
    acousticness: 0.3,
  });

  const handleChange = (key: keyof Profile, value: number) => {
    const newProfile = { ...profile, [key]: value };
    setProfile(newProfile);
    onProfileChange(newProfile);
  };

  return (
    <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
      <h3 className="font-medium text-gray-900">Target Profile</h3>
      
      <Slider
        label="BPM"
        value={profile.bpm}
        onChange={(v) => handleChange('bpm', v)}
        min={60}
        max={200}
        step={1}
      />
      
      <Slider
        label="Energy"
        value={profile.energy}
        onChange={(v) => handleChange('energy', v)}
      />
      
      <Slider
        label="Danceability"
        value={profile.danceability}
        onChange={(v) => handleChange('danceability', v)}
      />
      
      <Slider
        label="Valence (Mood)"
        value={profile.valence}
        onChange={(v) => handleChange('valence', v)}
      />
      
      <Slider
        label="Acousticness"
        value={profile.acousticness}
        onChange={(v) => handleChange('acousticness', v)}
      />
    </div>
  );
}
