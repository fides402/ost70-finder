import { NextRequest, NextResponse } from 'next/server';
import { youtubeClient } from '@/lib/youtube';
import { PrismaClient } from '@/generated/prisma';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const authUrl = youtubeClient.getAuthUrl();
    return NextResponse.json({ authUrl });
  } catch (error) {
    console.error('YouTube auth error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to get auth URL' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { code } = body;

    if (!code) {
      return NextResponse.json({ error: 'Authorization code required' }, { status: 400 });
    }

    const tokens = await youtubeClient.getTokens(code);

    return NextResponse.json({ tokens });
  } catch (error) {
    console.error('YouTube token error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to get tokens' },
      { status: 500 }
    );
  }
}
