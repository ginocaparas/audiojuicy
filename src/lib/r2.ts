import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

function getR2Config(): R2Config {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicUrl) {
    throw new Error(
      'Missing Cloudflare R2 configuration. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL in .env.local.'
    );
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl: publicUrl.replace(/\/+$/, ''),
  };
}

function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

/**
 * Generates a short-lived presigned PUT URL for uploading an audio file directly to Cloudflare R2.
 */
export async function createPresignedAudioUpload(storagePath: string, contentType: string) {
  const config = getR2Config();
  const client = createR2Client(config);

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: storagePath,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  const publicUrl = `${config.publicUrl}/${storagePath}`;

  return { uploadUrl, publicUrl, storagePath };
}

/**
 * Uploads an audio buffer directly to Cloudflare R2 and returns its public URL.
 */
export async function uploadR2AudioObject(
  storagePath: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const config = getR2Config();
  const client = createR2Client(config);

  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: storagePath,
      Body: body,
      ContentType: contentType,
    })
  );

  return `${config.publicUrl}/${storagePath}`;
}

/**
 * Fetches an audio object from Cloudflare R2 by its object key.
 */
export async function getR2AudioObject(storagePath: string) {
  const config = getR2Config();
  const client = createR2Client(config);

  return client.send(
    new GetObjectCommand({
      Bucket: config.bucketName,
      Key: storagePath,
    })
  );
}

/**
 * Deletes an audio object from Cloudflare R2 by its object key.
 */
export async function deleteR2AudioObject(storagePath: string) {
  const config = getR2Config();
  const client = createR2Client(config);

  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: storagePath,
    })
  );
}
