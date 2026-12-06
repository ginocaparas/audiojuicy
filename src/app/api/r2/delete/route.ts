import { NextResponse } from 'next/server';
import { deleteR2AudioObject } from '@/lib/r2';

const ADMIN_EMAIL = 'gino@streamenginestudios.com';
const FIREBASE_WEB_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCzkSgFznNU28DDU7dGDafqYFCwApC55JI';

async function verifyAdminIdToken(idToken: string): Promise<boolean> {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!response.ok) return false;
  const data = await response.json();
  const user = data?.users?.[0];
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified === true);
}

export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    if (!idToken || !(await verifyAdminIdToken(idToken))) {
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
