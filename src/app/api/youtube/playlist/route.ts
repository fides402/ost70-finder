import { NextRequest, NextResponse } from 'next/server';
import { youtubeClient } from '@/lib/youtube';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, description, trackIds, seedTitle, accessToken } = body;

    if (!title || !trackIds || !Array.isArray(trackIds)) {
      return NextResponse.json(
        { error: 'Title and trackIds array required' },
        { status: 400 }
      );
    }

    const playlistTitle = seedTitle
      ? `${title} - Similar to ${seedTitle}`
      : title;

    const playlistId = await youtubeClient.createPlaylist(
      playlistTitle,
      description || `Playlist created by OST70 Finder`,
      accessToken
    );

    if (!playlistId) {
      return NextResponse.json(
        { error: 'Failed to create playlist' },
        { status: 500 }
      );
    }

    const tracks = await prisma.track.findMany({
      where: { id: { in: trackIds } },
      include: { ytVideo: true },
    });

    let addedCount = 0;
    for (const track of tracks) {
      if (track.ytVideo?.videoId) {
        const added = await youtubeClient.addToPlaylist(
          playlistId,
          track.ytVideo.videoId,
          accessToken
        );
        if (added) addedCount++;
      }
    }

    await prisma.playlist.create({
      data: {
        ytPlaylistId: playlistId,
        title: playlistTitle,
        description,
        trackCount: addedCount,
      },
    });

    return NextResponse.json({
      playlistId,
      trackCount: addedCount,
      playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
    });
  } catch (error) {
    console.error('YouTube playlist error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create playlist' },
      { status: 500 }
    );
  }
}
