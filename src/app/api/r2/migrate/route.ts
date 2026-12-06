import { NextResponse } from 'next/server';
import { verifyAdminIdToken } from '@/lib/firebase-admin-auth';
import { uploadR2AudioObject } from '@/lib/r2';

const PROJECT_ID = 'whisperwaves-jtpeu';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    if (!(await verifyAdminIdToken(idToken))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const listRes = await fetch(`${FIRESTORE_BASE}/audio?pageSize=100`);
    if (!listRes.ok) {
      throw new Error(`Failed to list Firestore docs: HTTP ${listRes.status}`);
    }

    const listData = await listRes.json();
    const docs = listData.documents || [];
    const migrated: Array<{ id: string; title: string; url: string }> = [];
    const skipped: string[] = [];

    for (const doc of docs) {
      const id = doc.name.split('/').pop() as string;
      const title = doc.fields?.title?.stringValue || id;
      const currentUrl = doc.fields?.url?.stringValue || '';
      const storagePath = doc.fields?.storagePath?.stringValue || `audio/${id}.webm`;

      if (!currentUrl.includes('firebasestorage.googleapis.com')) {
        skipped.push(id);
        continue;
      }

      const audioRes = await fetch(currentUrl);
      if (!audioRes.ok) {
        throw new Error(`Failed to download ${title} (${id}): HTTP ${audioRes.status}`);
      }

      const arrayBuffer = await audioRes.arrayBuffer();
      const contentType = audioRes.headers.get('content-type') || 'audio/webm';
      const newUrl = await uploadR2AudioObject(storagePath, Buffer.from(arrayBuffer), contentType);

      const patchRes = await fetch(
        `https://firestore.googleapis.com/v1/${doc.name}?updateMask.fieldPaths=url&updateMask.fieldPaths=storagePath`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            fields: {
              url: { stringValue: newUrl },
              storagePath: { stringValue: storagePath },
            },
          }),
        }
      );

      if (!patchRes.ok) {
        const errText = await patchRes.text();
        throw new Error(`Firestore PATCH failed for ${id} (${patchRes.status}): ${errText}`);
      }

      migrated.push({ id, title, url: newUrl });
    }

    return NextResponse.json({ migrated, skipped });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Migration failed.';
    console.error('R2 migration error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
