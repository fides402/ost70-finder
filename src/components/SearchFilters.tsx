'use client';

import { useState } from 'react';

interface SearchFiltersProps {
  onSearch: (filters: SearchFilters) => void;
  isLoading?: boolean;
}

export interface SearchFilters {
  query: string;
  genre?: string;
  style?: string;
  country?: string;
  yearFrom?: number;
  yearTo?: number;
  label?: string;
}

const GENRES = [
  'Stage & Screen',
  'Soundtrack',
  'Electronic',
  'Rock',
  'Jazz',
  'Classical',
  'Funk / Soul',
  'Pop',
  'Folk',
  'Hip Hop',
  'Latin',
  'Blues',
  'Reggae',
  'World',
  'Classical',
];

const STYLES = [
  'Soundtrack',
  'Theme',
  'Score',
  'OST',
  'Ambient',
  'Experimental',
  'Progressive',
  'Psychedelic',
  'Disco',
  'Soul',
  'Funk',
  'Folk',
  'Pop Rock',
  'Jazz-Funk',
];

const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'UK', name: 'United Kingdom' },
  { code: 'Italy', name: 'Italy' },
  { code: 'France', name: 'France' },
  { code: 'Germany', name: 'Germany' },
  { code: 'Japan', name: 'Japan' },
  { code: 'Brazil', name: 'Brazil' },
  { code: 'Spain', name: 'Spain' },
  { code: 'Mexico', name: 'Mexico' },
  { code: 'Argentina', name: 'Argentina' },
];

export function SearchFilters({ onSearch, isLoading }: SearchFiltersProps) {
  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    genre: 'Soundtrack',
    style: '',
    country: '',
    yearFrom: 1970,
    yearTo: 1979,
    label: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(filters);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Search Query
          </label>
          <input
            type="text"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            placeholder="e.g., Ennio Morricone"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Genre
          </label>
          <select
            value={filters.genre}
            onChange={(e) => setFilters({ ...filters, genre: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            {GENRES.map((genre) => (
              <option key={genre} value={genre}>{genre}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Style
          </label>
          <select
            value={filters.style}
            onChange={(e) => setFilters({ ...filters, style: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">All Styles</option>
            {STYLES.map((style) => (
              <option key={style} value={style}>{style}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Country
          </label>
          <select
            value={filters.country}
            onChange={(e) => setFilters({ ...filters, country: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">All Countries</option>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>{country.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Year From
          </label>
          <input
            type="number"
            value={filters.yearFrom}
            onChange={(e) => setFilters({ ...filters, yearFrom: parseInt(e.target.value) })}
            min={1950}
            max={2025}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Year To
          </label>
          <input
            type="number"
            value={filters.yearTo}
            onChange={(e) => setFilters({ ...filters, yearTo: parseInt(e.target.value) })}
            min={1950}
            max={2025}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Label (optional)
          </label>
          <input
            type="text"
            value={filters.label}
            onChange={(e) => setFilters({ ...filters, label: e.target.value })}
            placeholder="e.g., RCA, United Artists"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? 'Searching...' : 'Search Discogs'}
      </button>
    </form>
  );
}
