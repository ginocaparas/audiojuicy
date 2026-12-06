/**
 * Migrates existing audio files from Firebase Storage to Cloudflare R2
 * and updates their Firestore `url` and `storagePath` fields.
 *
 * Usage:
 *   node --env-file=.env.local scripts/migrate-firebase-to-r2.mjs
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const PROJECT_ID = 'whisperwaves-jtpeu';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
  R2_PUBLIC_URL,
  GOOGLE_ACCESS_TOKEN,
} = process.env;

if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME || !R2_PUBLIC_URL) {
  console.error('Missing R2_* environment variables. Check .env.local.');
  process.exit(1);
}

const publicBaseUrl = R2_PUBLIC_URL.replace(/\/+$/, '');

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

async function listAudioDocs() {
  const res = await fetch(`${FIRESTORE_BASE}/audio?pageSize=100`);
  if (!res.ok) {
    throw new Error(`Failed to list Firestore docs: HTTP ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.documents || [];
}

async function updateFirestoreDoc(docName, newUrl, storagePath) {
  const headers = { 'Content-Type': 'application/json' };
  if (GOOGLE_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${GOOGLE_ACCESS_TOKEN}`;
  }

  const res = await fetch(
    `https://firestore.googleapis.com/v1/${docName}?updateMask.fieldPaths=url&updateMask.fieldPaths=storagePath`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        fields: {
          url: { stringValue: newUrl },
          storagePath: { stringValue: storagePath },
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Firestore PATCH failed (${res.status}): ${await res.text()}`);
  }
}

async function main() {
  const docs = await listAudioDocs();
  console.log(`Found ${docs.length} audio document(s) in Firestore.`);

  for (const doc of docs) {
    const id = doc.name.split('/').pop();
    const title = doc.fields?.title?.stringValue || id;
    const currentUrl = doc.fields?.url?.stringValue || '';
    const storagePath = doc.fields?.storagePath?.stringValue || `audio/${id}.webm`;

    if (!currentUrl.includes('firebasestorage.googleapis.com')) {
      console.log(`- Skipping "${title}" (${id}): already non-Firebase URL (${currentUrl})`);
      continue;
    }

    console.log(`- Downloading "${title}" from Firebase Storage...`);
    const audioRes = await fetch(currentUrl);
    if (!audioRes.ok) {
      throw new Error(`Failed to download ${currentUrl}: HTTP ${audioRes.status}`);
    }

    const arrayBuffer = await audioRes.arrayBuffer();
    const contentType = audioRes.headers.get('content-type') || 'audio/webm';

    console.log(`  Uploading to R2 at ${storagePath} (${arrayBuffer.byteLength} bytes)...`);
    await r2.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: storagePath,
        Body: Buffer.from(arrayBuffer),
        ContentType: contentType,
      })
    );

    const newUrl = `${publicBaseUrl}/${storagePath}`;
    await updateFirestoreDoc(doc.name, newUrl, storagePath);
    console.log(`  Updated Firestore doc ${id} -> ${newUrl}`);
  }

  console.log('Migration complete!');
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
