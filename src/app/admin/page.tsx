'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, Clock } from 'lucide-react';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';
import { getAudioList } from '@/app/actions';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

export default function AdminPage() {
  const { user, isAdmin, loading, signInWithGoogle, signOut } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [summary, setSummary] = useState<string | null>(null);
  const [isSyncingDurations, setIsSyncingDurations] = useState(false);

  const handleSyncDurations = async () => {
    setIsSyncingDurations(true);
    setSummary(null);
    try {
      const list = await getAudioList();
      const missing = list.filter((item) => typeof item.durationSeconds !== 'number' || item.durationSeconds <= 0);
      if (missing.length === 0) {
        setSummary('All audio cards already have durationSeconds saved.');
        return;
      }

      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      let updated = 0;

      for (const item of missing) {
        const src = item.url.includes('firebasestorage.googleapis.com')
          ? item.url
          : `/api/r2/audio/${item.storagePath}`;
        const res = await fetch(src);
        if (!res.ok) continue;
        const buffer = await audioCtx.decodeAudioData(await res.arrayBuffer());
        const secs = Math.round(buffer.duration);
        await updateDoc(doc(db, 'audio', item.id), { durationSeconds: secs });
        updated += 1;
      }

      await audioCtx.close().catch(() => {});
      const msg = `Synced durations for ${updated} audio card(s).`;
      setSummary(msg);
      toast({ title: 'Durations Synced', description: msg });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to sync durations.';
      setSummary(message);
      toast({ variant: 'destructive', title: 'Sync Failed', description: message });
    } finally {
      setIsSyncingDurations(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (user && isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
        <div className="w-full max-w-md space-y-4 rounded-lg border bg-card p-6">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
          </div>

          <Button onClick={handleSyncDurations} variant="outline" className="w-full" disabled={isSyncingDurations}>
            {isSyncingDurations ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Clock className="mr-2 h-4 w-4" />
            )}
            {isSyncingDurations ? 'Syncing Durations...' : 'Sync Missing Audio Durations'}
          </Button>

          {summary && (
            <p className="text-center text-sm text-muted-foreground">{summary}</p>
          )}

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="w-full" onClick={() => router.push('/')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Button>
            <Button variant="ghost" className="w-full" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Image
            src="/images/audiojuicy-logo.png"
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
