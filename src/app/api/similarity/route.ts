import { NextRequest, NextResponse } from 'next/server';
import { findSimilarTracks, findSimilarToProfile } from '@/lib/similarity';
import type { Weights } from '@/types/similarity';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { seedTrackId, targetProfile, weights, allowPartial } = body;

    let similarTracks;

    if (seedTrackId) {
      similarTracks = await findSimilarTracks(
        seedTrackId,
        weights as Weights || undefined,
        allowPartial
      );
    } else if (targetProfile) {
      similarTracks = await findSimilarToProfile(
        targetProfile,
        weights as Weights || undefined,
        allowPartial
      );
    } else {
      return NextResponse.json(
        { error: 'Either seedTrackId or targetProfile required' },
        { status: 400 }
      );
    }

    return NextResponse.json({ tracks: similarTracks });
  } catch (error) {
    console.error('Similarity API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to compute similarity' },
      { status: 500 }
    );
  }
}
