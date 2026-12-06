import { createHmac, timingSafeEqual } from 'crypto';

function getSigningSecret(): string {
  const secret = process.env.PLAYBACK_SIGNING_SECRET || process.env.R2_SECRET_ACCESS_KEY;
  if (!secret) {
    throw new Error('Missing PLAYBACK_SIGNING_SECRET or R2_SECRET_ACCESS_KEY.');
  }
  return secret;
}

export function signPlaybackPath(storagePath: string, ttlSeconds = 60): { exp: number; sig: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${storagePath}:${exp}`;
  const sig = createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return { exp, sig };
}

export function verifyPlaybackToken(
  storagePath: string,
  expParam: string | null,
  sigParam: string | null
): boolean {
  if (!expParam || !sigParam) return false;
  const exp = Number(expParam);
  if (!Number.isInteger(exp)) return false;

  const now = Math.floor(Date.now() / 1000);
  if (exp < now || exp - now > 300) {
    return false;
  }

  const expected = createHmac('sha256', getSigningSecret())
    .update(`${storagePath}:${exp}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sigParam);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;

  return timingSafeEqual(sigBuf, expectedBuf);
}
