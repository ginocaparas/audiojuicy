'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { useToast } from './use-toast';
import { useRouter } from 'next/navigation';

const ADMIN_EMAIL = 'gino@streamenginestudios.com';
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,24}$/;

interface AuthContextType {
  user: User | null;
  username: string | null;
  isAdmin: boolean;
  isPasswordUser: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleUser: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, username: string, password: string) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setLoading(true);
      if (currentUser) {
        setUser(currentUser);
        setIsAdmin(currentUser.email === ADMIN_EMAIL);
        try {
          const profileSnap = await getDoc(doc(db, 'users', currentUser.uid));
          if (profileSnap.exists() && typeof profileSnap.data()?.username === 'string') {
            setUsername(profileSnap.data().username);
          } else {
            setUsername(currentUser.displayName || currentUser.email?.split('@')[0] || null);
          }
        } catch {
          setUsername(currentUser.displayName || currentUser.email?.split('@')[0] || null);
        }
      } else {
        setUser(null);
        setUsername(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isPasswordUser = Boolean(
    user?.providerData.some((provider) => provider.providerId === 'password')
  );

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email !== ADMIN_EMAIL) {
        await firebaseSignOut(auth);
        toast({
          variant: 'destructive',
          title: 'Unauthorized',
          description: 'You are not authorized to access the admin console.',
        });
        router.push('/');
      } else {
        toast({ title: 'Signed In', description: 'Welcome, admin!' });
        router.push('/');
      }
    } catch (error: any) {
      console.error('Google Sign-In Error:', error);
      toast({
        variant: 'destructive',
        title: 'Sign-in Failed',
        description: error.message || 'An unknown error occurred.',
      });
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogleUser = async (): Promise<boolean> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const signedInUser = result.user;
      const userDocRef = doc(db, 'users', signedInUser.uid);
      const userSnap = await getDoc(userDocRef);

      if (!userSnap.exists()) {
        const rawBase = (signedInUser.displayName || signedInUser.email?.split('@')[0] || 'user')
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 18);
        const fallbackUsername =
          rawBase.length >= 3 ? rawBase : `user_${signedInUser.uid.slice(0, 6)}`;
        await setDoc(userDocRef, {
          username: fallbackUsername,
          createdAt: serverTimestamp(),
        });
        setUsername(fallbackUsername);
      }

      toast({ title: 'Welcome!', description: `Signed in as ${signedInUser.email}` });
      return true;
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Google Sign-In Failed',
        description: error.message || 'Could not sign in with Google.',
      });
      return false;
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      toast({ title: 'Welcome back!', description: 'Signed in successfully.' });
      return true;
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Failed',
        description: error.message || 'Invalid email or password.',
      });
      return false;
    }
  };

  const signUpWithEmail = async (
    email: string,
    desiredUsername: string,
    password: string
  ): Promise<boolean> => {
    const cleanUsername = desiredUsername.trim();
    if (!USERNAME_REGEX.test(cleanUsername)) {
      toast({
        variant: 'destructive',
        title: 'Invalid Username',
        description: 'Username must be 3–24 characters (letters, numbers, _ or -).',
      });
      return false;
    }

    if (password.length < 8) {
      toast({
        variant: 'destructive',
        title: 'Weak Password',
        description: 'Password must be at least 8 characters.',
      });
      return false;
    }

    try {
      const usernameKey = cleanUsername.toLowerCase();
      const usernameRef = doc(db, 'usernames', usernameKey);
      const existingUsername = await getDoc(usernameRef);
      if (existingUsername.exists()) {
        toast({
          variant: 'destructive',
          title: 'Username Taken',
          description: 'Please choose a different username.',
        });
        return false;
      }

      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(credential.user, { displayName: cleanUsername });

      await setDoc(usernameRef, {
        uid: credential.user.uid,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', credential.user.uid), {
        username: cleanUsername,
        createdAt: serverTimestamp(),
      });

      setUsername(cleanUsername);
      toast({ title: 'Account Created', description: `Welcome, ${cleanUsername}!` });
      return true;
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Sign Up Failed',
        description: error.message || 'Could not create account.',
      });
      return false;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<boolean> => {
    if (!user || !user.email) return false;
    if (newPassword.length < 8) {
      toast({
        variant: 'destructive',
        title: 'Weak Password',
        description: 'New password must be at least 8 characters.',
      });
      return false;
    }

    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      toast({ title: 'Password Updated', description: 'Your password has been changed.' });
      return true;
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Password Update Failed',
        description: error.message || 'Check your current password and try again.',
      });
      return false;
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await firebaseSignOut(auth);
      toast({ title: 'Signed Out', description: 'You have been signed out.' });
      router.push('/');
    } catch (error: any) {
      console.error('Sign Out Error:', error);
      toast({
        variant: 'destructive',
        title: 'Sign-out Failed',
        description: error.message || 'An unknown error occurred.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        username,
        isAdmin,
        isPasswordUser,
        loading,
        signInWithGoogle,
        signInWithGoogleUser,
        signInWithEmail,
        signUpWithEmail,
        changePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
