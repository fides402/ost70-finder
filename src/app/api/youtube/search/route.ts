import { NextRequest, NextResponse } from 'next/server';
import { youtubeClient } from '@/lib/youtube';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { trackIds, accessToken } = body;

    if (!trackIds || !Array.isArray(trackIds)) {
      return NextResponse.json({ error: 'trackIds array required' }, { status: 400 });
    }

    const tracks = await prisma.track.findMany({
      where: { id: { in: trackIds } },
      include: { release: true },
    });

    await youtubeClient.searchAndSaveVideos(
      tracks.map(t => ({
        id: t.id,
        artist: t.artist,
        title: t.title,
        year: t.release.year || undefined,
      }))
    );

    const updatedTracks = await prisma.track.findMany({
      where: { id: { in: trackIds } },
      include: { ytVideo: true },
    });

    const videos: Record<string, any> = {};
    for (const track of updatedTracks) {
      videos[track.id] = track.ytVideo;
    }

    return NextResponse.json({ videos });
  } catch (error) {
    console.error('YouTube search error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to search videos' },
      { status: 500 }
    );
  }
}
