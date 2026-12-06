'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, CloudUpload } from 'lucide-react';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';

export default function AdminPage() {
  const { user, isAdmin, loading, signInWithGoogle, signOut } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationSummary, setMigrationSummary] = useState<string | null>(null);

  const handleMigrateToR2 = async () => {
    if (!user) return;
    setIsMigrating(true);
    setMigrationSummary(null);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/r2/migrate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Migration failed.');
      }

      const msg = `Migrated ${data.migrated.length} file(s) to R2 (${data.skipped.length} skipped).`;
      setMigrationSummary(msg);
      toast({ title: 'Migration Complete', description: msg });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Migration failed.';
      setMigrationSummary(message);
      toast({ variant: 'destructive', title: 'Migration Failed', description: message });
    } finally {
      setIsMigrating(false);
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
            <h1 className="text-2xl font-semibold tracking-tight">Admin Console</h1>
            <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
          </div>

          <Button onClick={handleMigrateToR2} className="w-full" disabled={isMigrating}>
            {isMigrating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="mr-2 h-4 w-4" />
            )}
            {isMigrating ? 'Migrating Legacy Audio...' : 'Migrate Legacy Audio to Cloudflare R2'}
          </Button>

          {migrationSummary && (
            <p className="text-center text-sm text-muted-foreground">{migrationSummary}</p>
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
