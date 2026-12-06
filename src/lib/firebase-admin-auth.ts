const ADMIN_EMAIL = 'gino@streamenginestudios.com';
const FIREBASE_WEB_API_KEY =
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCzkSgFznNU28DDU7dGDafqYFCwApC55JI';

/**
 * Verifies a Firebase Auth ID token and confirms the user is the verified admin.
 */
export async function verifyAdminIdToken(idToken: string): Promise<boolean> {
  if (!idToken) return false;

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
