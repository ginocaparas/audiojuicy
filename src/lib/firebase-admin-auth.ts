const ADMIN_EMAIL = 'gino@streamenginestudios.com';
const FIREBASE_WEB_API_KEY =
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCzkSgFznNU28DDU7dGDafqYFCwApC55JI';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

/**
 * Verifies a Firebase Auth ID token and returns the authenticated user's identity.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseUser | null> {
  if (!idToken) return null;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!response.ok) return null;
  const data = await response.json();
  const user = data?.users?.[0];
  if (!user || !user.localId) return null;

  const email = typeof user.email === 'string' ? user.email : '';
  const emailVerified = Boolean(user.emailVerified);

  return {
    uid: user.localId,
    email,
    emailVerified,
    isAdmin: emailVerified && email === ADMIN_EMAIL,
  };
}

/**
 * Verifies a Firebase Auth ID token and confirms the user is the verified admin.
 */
export async function verifyAdminIdToken(idToken: string): Promise<boolean> {
  const user = await verifyFirebaseIdToken(idToken);
  return Boolean(user?.isAdmin);
}
