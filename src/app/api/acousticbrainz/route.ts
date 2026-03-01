import { NextRequest, NextResponse } from 'next/server';
import { acousticBrainzClient } from '@/lib/acousticbrainz';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { trackIds } = body;

    if (!trackIds || !Array.isArray(trackIds)) {
      return NextResponse.json({ error: 'trackIds array required' }, { status: 400 });
    }

    const tracks = await prisma.track.findMany({
      where: { id: { in: trackIds } },
      include: { mbMatch: true },
    });

    const tracksWithMbids = tracks
      .filter(t => t.mbMatch?.mbid)
      .map(t => ({
        id: t.id,
        mbid: t.mbMatch!.mbid,
      }));

    await acousticBrainzClient.fetchFeaturesForTracks(tracksWithMbids);

    const updatedTracks = await prisma.track.findMany({
      where: { id: { in: trackIds } },
      include: { abFeatures: true },
    });

    const featuresMap: Record<string, any> = {};
    for (const track of updatedTracks) {
      featuresMap[track.id] = track.abFeatures;
    }

    return NextResponse.json({ features: featuresMap });
  } catch (error) {
    console.error('AcousticBrainz API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch features' },
      { status: 500 }
    );
  }
}
