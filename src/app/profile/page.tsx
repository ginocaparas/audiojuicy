'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutGrid,
  List as ListIcon,
  Loader2,
  LogOut,
  Trash2,
  UploadCloud,
  UserCog,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { getUserAudioList } from '@/app/actions';
import type { AudioData } from '@/components/audio-list';
import { AudioPlayer } from '@/components/audio-player';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { db, storage } from '@/lib/firebase';
import { deleteDoc, doc } from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';

type ProfileSection = 'uploads' | 'account';
type ViewMode = 'grid' | 'list';

function formatDuration(seconds?: number) {
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function ProfilePage() {
  const { user, username, isPasswordUser, loading, changePassword, signOut } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [section, setSection] = useState<ProfileSection>('uploads');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [uploads, setUploads] = useState<AudioData[]>([]);
  const [isLoadingUploads, setIsLoadingUploads] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  // Account / Change Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    setIsLoadingUploads(true);
    getUserAudioList(user.uid)
      .then((list) => {
        if (active) setUploads(list);
      })
      .finally(() => {
        if (active) setIsLoadingUploads(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  useEffect(() => {
    const handleAudioUploaded = (event: Event) => {
      const customEvent = event as CustomEvent<AudioData>;
      const newAudio = customEvent.detail;
      if (!newAudio?.id || newAudio.userId !== user?.uid) return;
      setUploads((prev) =>
        prev.some((item) => item.id === newAudio.id) ? prev : [newAudio, ...prev]
      );
    };
    window.addEventListener('audio:uploaded', handleAudioUploaded);
    return () => window.removeEventListener('audio:uploaded', handleAudioUploaded);
  }, [user?.uid]);

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    );
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? uploads.map((item) => item.id) : []);
  };

  const confirmDelete = async () => {
    if (!user || pendingDeleteIds.length === 0) return;
    setIsDeleting(true);
    try {
      const idToken = await user.getIdToken();
      const toDelete = uploads.filter((item) => pendingDeleteIds.includes(item.id));

      for (const item of toDelete) {
        if (item.url.includes('firebasestorage.googleapis.com')) {
          await deleteObject(ref(storage, item.storagePath));
        } else {
          const res = await fetch('/api/r2/delete', {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ storagePath: item.storagePath, audioId: item.id }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || `Failed to delete "${item.title}"`);
          }
        }
        await deleteDoc(doc(db, 'audio', item.id));
      }

      setUploads((prev) => prev.filter((item) => !pendingDeleteIds.includes(item.id)));
      setSelectedIds((prev) => prev.filter((id) => !pendingDeleteIds.includes(id)));
      toast({
        title: 'Deleted',
        description: `Deleted ${toDelete.length} audio file(s).`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not delete selected files.';
      toast({ variant: 'destructive', title: 'Delete failed', description: msg });
    } finally {
      setIsDeleting(false);
      setPendingDeleteIds([]);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setPasswordError('');
    setIsUpdatingPassword(true);
    const ok = await changePassword(currentPassword, newPassword);
    setIsUpdatingPassword(false);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const allSelected = uploads.length > 0 && selectedIds.length === uploads.length;

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <div className="container mx-auto flex flex-1 flex-col gap-6 px-4 py-8 md:flex-row md:px-6">
        {/* Left Sidebar */}
        <aside className="w-full shrink-0 space-y-2 md:w-56">
          <div className="rounded-lg border bg-card p-4 mb-3">
            <p className="text-sm font-semibold truncate">{username || user.displayName || 'User'}</p>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          </div>

          <nav className="flex flex-col gap-1">
            <Button
              variant={section === 'uploads' ? 'secondary' : 'ghost'}
              className="justify-start"
              onClick={() => setSection('uploads')}
            >
              <UploadCloud className="mr-2 h-4 w-4" />
              Uploads
            </Button>
            <Button
              variant={section === 'account' ? 'secondary' : 'ghost'}
              className="justify-start"
              onClick={() => setSection('account')}
            >
              <UserCog className="mr-2 h-4 w-4" />
              Account
            </Button>
            <Button variant="ghost" className="justify-start text-destructive hover:text-destructive" onClick={signOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Log Out
            </Button>
            <Button variant="ghost" className="justify-start mt-2" asChild>
              <Link href="/">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Home
              </Link>
            </Button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0">
          {section === 'uploads' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">My Uploads</h1>
                  <p className="text-sm text-muted-foreground">
                    Manage recordings uploaded by @{username || user.displayName || 'you'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {uploads.length > 0 && (
                    <div className="flex items-center gap-2 mr-2">
                      <Checkbox
                        id="select-all-uploads"
                        checked={allSelected}
                        onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                      />
                      <Label htmlFor="select-all-uploads" className="text-sm cursor-pointer">
                        Select All
                      </Label>
                    </div>
                  )}

                  {selectedIds.length > 0 && (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => setPendingDeleteIds(selectedIds)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete ({selectedIds.length})
                    </Button>
                  )}

                  <div className="flex rounded-md border">
                    <Button
                      variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                      size="icon"
                      onClick={() => setViewMode('grid')}
                      aria-label="Grid view"
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                      size="icon"
                      onClick={() => setViewMode('list')}
                      aria-label="List view"
                    >
                      <ListIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {isLoadingUploads ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : uploads.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    You haven&apos;t uploaded any recordings while signed in yet.
                  </CardContent>
                </Card>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {uploads.map((item) => {
                    const formatted = formatDuration(item.durationSeconds);
                    const playbackSrc = item.url.includes('firebasestorage.googleapis.com')
                      ? item.url
                      : `/api/r2/audio/${item.storagePath}`;
                    const isChecked = selectedIds.includes(item.id);
                    return (
                      <Card key={item.id} className="flex flex-col bg-card/50">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={(checked) => toggleSelect(item.id, Boolean(checked))}
                                className="mt-1"
                              />
                              <div className="min-w-0">
                                <CardTitle className="text-base break-words">
                                  {item.title}
                                  {formatted && (
                                    <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                                      ({formatted})
                                    </span>
                                  )}
                                </CardTitle>
                                <CardDescription className="line-clamp-2 mt-1">
                                  {item.description}
                                </CardDescription>
                              </div>
                            </div>
                            <Button
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              disabled={isDeleting}
                              onClick={() => setPendingDeleteIds([item.id])}
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="mt-auto space-y-3">
                          <div className="flex flex-wrap gap-1.5">
                            {item.tags.map((tag) => (
                              <Badge key={tag} variant="secondary" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                          <AudioPlayer src={playbackSrc} />
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  {uploads.map((item) => {
                    const formatted = formatDuration(item.durationSeconds);
                    const playbackSrc = item.url.includes('firebasestorage.googleapis.com')
                      ? item.url
                      : `/api/r2/audio/${item.storagePath}`;
                    const isChecked = selectedIds.includes(item.id);
                    return (
                      <Card key={item.id} className="bg-card/50">
                        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) => toggleSelect(item.id, Boolean(checked))}
                              className="mt-1"
                            />
                            <div className="min-w-0 space-y-1">
                              <p className="font-semibold break-words">
                                {item.title}
                                {formatted && (
                                  <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                                    ({formatted})
                                  </span>
                                )}
                              </p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {item.description}
                              </p>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {item.tags.map((tag) => (
                                  <Badge key={tag} variant="secondary" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:w-80 shrink-0">
                            <div className="flex-1">
                              <AudioPlayer src={playbackSrc} />
                            </div>
                            <Button
                              variant="destructive"
                              size="icon"
                              disabled={isDeleting}
                              onClick={() => setPendingDeleteIds([item.id])}
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <Card className="max-w-md">
              <CardHeader>
                <CardTitle>Account</CardTitle>
                <CardDescription>
                  Manage your account security and password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1 text-sm">
                  <p>
                    <span className="text-muted-foreground">Username:</span>{' '}
                    <span className="font-medium">{username || user.displayName || '—'}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Email:</span>{' '}
                    <span className="font-medium">{user.email}</span>
                  </p>
                </div>

                {isPasswordUser ? (
                  <form onSubmit={handlePasswordSubmit} className="space-y-3 border-t pt-4">
                    <h2 className="text-sm font-semibold">Change Password</h2>
                    <div className="space-y-1">
                      <Label htmlFor="profile-current-password">Current Password</Label>
                      <Input
                        id="profile-current-password"
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        disabled={isUpdatingPassword}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="profile-new-password">New Password</Label>
                      <Input
                        id="profile-new-password"
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={isUpdatingPassword}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="profile-confirm-password">Confirm New Password</Label>
                      <Input
                        id="profile-confirm-password"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={isUpdatingPassword}
                      />
                    </div>
                    {passwordError && <p className="text-xs text-destructive">{passwordError}</p>}
                    <Button type="submit" disabled={isUpdatingPassword}>
                      {isUpdatingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Update Password
                    </Button>
                  </form>
                ) : (
                  <p className="border-t pt-4 text-sm text-muted-foreground">
                    You signed in with Google. Password management is handled through your Google account.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </main>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={pendingDeleteIds.length > 0}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDeleteIds([]);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDeleteIds.length} recording(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {pendingDeleteIds.length === 1 ? 'this file' : 'these files'}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
