
'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import Image from 'next/image';

export default function AdminPage() {
  const { user, isAdmin, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && isAdmin) {
      router.push('/');
    }
  }, [user, isAdmin, loading, router]);

  if (loading || (user && isAdmin)) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
             <Image
                src="https://i.imgur.com/qz57lvV.png"
                alt="WhisperWaves Logo"
                width={200}
                height={80}
                className="mx-auto"
                data-ai-hint="logo brand"
            />
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Admin Console</h1>
            <p className="text-sm text-muted-foreground">Sign in to manage content</p>
        </div>
        
        <Button onClick={signInWithGoogle} className="w-full">
          Sign In with Google
        </Button>
        <p className="mt-4 px-8 text-center text-xs text-muted-foreground">
            Only authorized administrators may sign in. By signing in, you agree to our terms and conditions.
        </p>
      </div>
    </div>
  );
}
