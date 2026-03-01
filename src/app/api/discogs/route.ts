import { NextRequest, NextResponse } from 'next/server';
import { discogsClient } from '@/lib/discogs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, genre, style, country, yearFrom, yearTo, label } = body;

    const tracks = await discogsClient.fetchTrackCandidates({
      query,
      genre,
      style,
      country,
      yearFrom,
      yearTo,
      label,
    });

    return NextResponse.json({ tracks });
  } catch (error) {
    console.error('Discogs API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch tracks' },
      { status: 500 }
    );
  }
}
