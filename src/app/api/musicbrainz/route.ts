import { NextRequest, NextResponse } from 'next/server';
import { musicBrainzClient } from '@/lib/musicbrainz';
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
      include: { release: true },
    });

    const mbids = await musicBrainzClient.matchTracks(
      tracks.map(t => ({
        id: t.id,
        artist: t.artist,
        title: t.title,
        year: t.release.year || undefined,
      }))
    );

    return NextResponse.json({ mbids: Object.fromEntries(mbids) });
  } catch (error) {
    console.error('MusicBrainz API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to match tracks' },
      { status: 500 }
    );
  }
}
