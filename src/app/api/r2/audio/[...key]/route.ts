import { NextResponse } from 'next/server';
import { getR2AudioObject } from '@/lib/r2';

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const storagePath = Array.isArray(key) ? key.join('/') : '';

    if (!storagePath.startsWith('audio/') || storagePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid audio key.' }, { status: 400 });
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
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('R2 audio fetch error:', error);
    return NextResponse.json({ error: 'Failed to load audio from R2.' }, { status: 502 });
  }
}
