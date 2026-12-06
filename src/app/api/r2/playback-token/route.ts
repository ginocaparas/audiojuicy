import { NextResponse } from 'next/server';
import { signPlaybackPath } from '@/lib/playback-token';

export async function POST(request: Request) {
  try {
    const secFetchSite = request.headers.get('sec-fetch-site');
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const storagePath = typeof body?.storagePath === 'string' ? body.storagePath : '';

    if (!storagePath.startsWith('audio/') || storagePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid storagePath.' }, { status: 400 });
    }

    const { exp, sig } = signPlaybackPath(storagePath, 60);
    const url = `/api/r2/audio/${storagePath}?exp=${exp}&sig=${encodeURIComponent(sig)}`;

    return NextResponse.json({ url });
  } catch (error) {
    console.error('Playback token error:', error);
    return NextResponse.json({ error: 'Failed to create playback token.' }, { status: 500 });
  }
}
