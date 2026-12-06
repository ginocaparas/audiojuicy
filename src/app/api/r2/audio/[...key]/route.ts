import { NextResponse } from 'next/server';
import { getR2AudioObject } from '@/lib/r2';
import { verifyPlaybackToken } from '@/lib/playback-token';

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const secFetchSite = request.headers.get('sec-fetch-site');
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { key } = await context.params;
    const storagePath = Array.isArray(key) ? key.join('/') : '';

    if (!storagePath.startsWith('audio/') || storagePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid audio key.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const exp = searchParams.get('exp');
    const sig = searchParams.get('sig');

    if (!verifyPlaybackToken(storagePath, exp, sig)) {
      return NextResponse.json({ error: 'Invalid or expired playback token.' }, { status: 403 });
    }

    const result = await getR2AudioObject(storagePath);
    if (!result.Body) {
      return NextResponse.json({ error: 'Audio not found.' }, { status: 404 });
    }

    const bytes = await result.Body.transformToByteArray();

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': result.ContentType || 'audio/webm',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('R2 audio fetch error:', error);
    return NextResponse.json({ error: 'Failed to load audio from R2.' }, { status: 502 });
  }
}
