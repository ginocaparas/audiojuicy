import { NextResponse } from 'next/server';
import { deleteR2AudioObject } from '@/lib/r2';
import { verifyFirebaseIdToken } from '@/lib/firebase-admin-auth';

const PROJECT_ID = 'whisperwaves-jtpeu';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    const caller = await verifyFirebaseIdToken(idToken);
    if (!caller) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const storagePath = typeof body?.storagePath === 'string' ? body.storagePath : '';
    const audioId = typeof body?.audioId === 'string' ? body.audioId : '';

    if (!storagePath.startsWith('audio/')) {
      return NextResponse.json({ error: 'Invalid storagePath.' }, { status: 400 });
    }

    if (!caller.isAdmin) {
      if (!audioId) {
        return NextResponse.json({ error: 'audioId is required.' }, { status: 400 });
      }

      const docRes = await fetch(`${FIRESTORE_BASE}/audio/${encodeURIComponent(audioId)}`);
      if (!docRes.ok) {
        return NextResponse.json({ error: 'Audio document not found.' }, { status: 404 });
      }
      const docData = await docRes.json();
      const ownerUid = docData?.fields?.userId?.stringValue;
      const docStoragePath = docData?.fields?.storagePath?.stringValue;

      if (ownerUid !== caller.uid || docStoragePath !== storagePath) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    await deleteR2AudioObject(storagePath);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete object from R2.';
    console.error('R2 delete error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
