import { NextResponse } from 'next/server';
import { createPresignedAudioUpload } from '@/lib/r2';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_CONTENT_TYPES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawContentType = typeof body?.contentType === 'string' ? body.contentType.toLowerCase().split(';')[0].trim() : '';
    const fileSize = typeof body?.fileSize === 'number' ? body.fileSize : 0;

    const ext = ALLOWED_CONTENT_TYPES[rawContentType];
    if (!ext) {
      return NextResponse.json(
        { error: 'Only WebM, MP3, WAV, and M4A audio files are allowed.' },
        { status: 400 }
      );
    }

    if (fileSize <= 0 || fileSize > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'File size must be between 1 byte and 10 MB.' },
        { status: 400 }
      );
    }

    const storagePath = `audio/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const result = await createPresignedAudioUpload(storagePath, rawContentType);

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create upload URL.';
    console.error('R2 presign error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
