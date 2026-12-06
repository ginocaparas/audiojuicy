'use client';

import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ArrowLeft, Clock, Bold, Italic, Underline, Link2, Megaphone } from 'lucide-react';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';
import { getAnnouncement, getAudioList } from '@/app/actions';
import { db } from '@/lib/firebase';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { sanitizeAnnouncementHtml } from '@/lib/sanitize-html';

export default function AdminPage() {
  const { user, isAdmin, loading, signInWithGoogle, signOut } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [summary, setSummary] = useState<string | null>(null);
  const [isSyncingDurations, setIsSyncingDurations] = useState(false);

  // Announcement editor state
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedSelectionRef = useRef<Range | null>(null);
  const [announcementEnabled, setAnnouncementEnabled] = useState(true);
  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');

  useEffect(() => {
    if (!user || !isAdmin) return;
    getAnnouncement().then((data) => {
      if (data) {
        setAnnouncementEnabled(data.enabled);
        if (editorRef.current) {
          editorRef.current.innerHTML = sanitizeAnnouncementHtml(data.contentHtml);
        }
      }
    });
  }, [user, isAdmin]);

  const applyFormat = (command: 'bold' | 'italic' | 'underline') => {
    editorRef.current?.focus();
    document.execCommand(command, false);
  };

  const openLinkPrompt = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      savedSelectionRef.current = selection.getRangeAt(0).cloneRange();
    }
    setShowLinkInput((prev) => !prev);
  };

  const insertLink = () => {
    const trimmed = linkUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      toast({
        variant: 'destructive',
        title: 'Invalid URL',
        description: 'Link URL must start with http:// or https://',
      });
      return;
    }

    editorRef.current?.focus();
    const selection = window.getSelection();
    if (savedSelectionRef.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedSelectionRef.current);
    }

    const selectedText = selection?.toString();
    if (selectedText) {
      document.execCommand('createLink', false, trimmed);
    } else {
      const safeHref = trimmed.replace(/"/g, '&quot;');
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${safeHref}</a>`
      );
    }

    savedSelectionRef.current = null;
    setLinkUrl('https://');
    setShowLinkInput(false);
  };

  const handleSaveAnnouncement = async () => {
    if (!editorRef.current) return;
    setIsSavingAnnouncement(true);
    try {
      const cleanHtml = sanitizeAnnouncementHtml(editorRef.current.innerHTML);
      await setDoc(doc(db, 'siteConfig', 'announcement'), {
        contentHtml: cleanHtml,
        enabled: announcementEnabled && cleanHtml.length > 0,
        updatedAt: serverTimestamp(),
      });
      toast({
        title: 'Announcement Saved',
        description:
          announcementEnabled && cleanHtml.length > 0
            ? 'Your announcement is now live on the home page.'
            : 'Announcement hidden from the home page.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save announcement.';
      toast({ variant: 'destructive', title: 'Save Failed', description: message });
    } finally {
      setIsSavingAnnouncement(false);
    }
  };

  const handleSyncDurations = async () => {
    setIsSyncingDurations(true);
    setSummary(null);
    try {
      const list = await getAudioList();
      const missing = list.filter(
        (item) => typeof item.durationSeconds !== 'number' || item.durationSeconds <= 0
      );
      if (missing.length === 0) {
        setSummary('All audio cards already have durationSeconds saved.');
        return;
      }

      const audioCtx = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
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
        <div className="w-full max-w-xl space-y-6 rounded-lg border bg-card p-6">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
          </div>

          {/* Announcement Editor */}
          <div className="space-y-3 rounded-lg border bg-background/60 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold">Home Page Announcement</h2>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="announcement-enabled"
                  checked={announcementEnabled}
                  onCheckedChange={(checked) => setAnnouncementEnabled(Boolean(checked))}
                />
                <Label htmlFor="announcement-enabled" className="text-xs cursor-pointer">
                  Visible
                </Label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-md border bg-card p-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyFormat('bold')}
                aria-label="Bold"
              >
                <Bold className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyFormat('italic')}
                aria-label="Italic"
              >
                <Italic className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyFormat('underline')}
                aria-label="Underline"
              >
                <Underline className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={openLinkPrompt}
                aria-label="Add Link"
              >
                <Link2 className="h-4 w-4 mr-1" />
                <span className="text-xs">Link</span>
              </Button>
            </div>

            {showLinkInput && (
              <div className="flex gap-2">
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="h-8 text-xs"
                />
                <Button type="button" size="sm" className="h-8" onClick={insertLink}>
                  Insert
                </Button>
              </div>
            )}

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              aria-label="Announcement editor"
              className="min-h-[96px] w-full rounded-md border border-accent/60 bg-[#3b0a24] p-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent [&_a]:underline [&_a]:text-pink-200"
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSavingAnnouncement}
                onClick={() => {
                  if (editorRef.current) editorRef.current.innerHTML = '';
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSavingAnnouncement}
                onClick={handleSaveAnnouncement}
              >
                {isSavingAnnouncement && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Post Announcement
              </Button>
            </div>
          </div>

          <Button
            onClick={handleSyncDurations}
            variant="outline"
            className="w-full"
            disabled={isSyncingDurations}
          >
            {isSyncingDurations ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Clock className="mr-2 h-4 w-4" />
            )}
            {isSyncingDurations ? 'Syncing Durations...' : 'Sync Missing Audio Durations'}
          </Button>

          {summary && <p className="text-center text-sm text-muted-foreground">{summary}</p>}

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
