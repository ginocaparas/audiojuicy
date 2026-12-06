import { NextResponse } from 'next/server';
import { createPresignedAudioUpload } from '@/lib/r2';

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const contentType = typeof body?.contentType === 'string' ? body.contentType : '';
    const fileSize = typeof body?.fileSize === 'number' ? body.fileSize : 0;

    if (!contentType.startsWith('audio/')) {
      return NextResponse.json(
        { error: 'Only audio/* content types are allowed.' },
        { status: 400 }
      );
    }

    if (fileSize <= 0 || fileSize >= MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'File size must be between 1 byte and 50 MB.' },
        { status: 400 }
      );
    }

    const storagePath = `audio/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webm`;
    const result = await createPresignedAudioUpload(storagePath, contentType);

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create upload URL.';
    console.error('R2 presign error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
