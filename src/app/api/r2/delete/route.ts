import { NextResponse } from 'next/server';
import { deleteR2AudioObject } from '@/lib/r2';
import { verifyAdminIdToken } from '@/lib/firebase-admin-auth';

export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    if (!(await verifyAdminIdToken(idToken))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const storagePath = typeof body?.storagePath === 'string' ? body.storagePath : '';

    if (!storagePath.startsWith('audio/')) {
      return NextResponse.json({ error: 'Invalid storagePath.' }, { status: 400 });
    }

    await deleteR2AudioObject(storagePath);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete object from R2.';
    console.error('R2 delete error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
