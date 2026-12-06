
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AudioPlayer } from '@/components/audio-player';
import type { AudioData } from '@/components/audio-list';
import { Tag, Download, FileType, Loader2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { storage, db } from '@/lib/firebase';
import { ref, deleteObject } from 'firebase/storage';
import { doc, deleteDoc } from 'firebase/firestore';
import { audioBufferToWav } from '@/lib/wav-encoder';
import { useAuth } from '@/hooks/use-auth';


interface AudioCardProps {
  audio: AudioData;
  deleteAudioFromList: (id: string) => void;
}

const audioContext = typeof window !== 'undefined' ? new window.AudioContext() : null;

export function AudioCard({ audio, deleteAudioFromList }: AudioCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(
    typeof audio.durationSeconds === 'number' ? audio.durationSeconds : null
  );
  const { toast } = useToast();
  const { user, isAdmin } = useAuth();

  const formatDuration = (seconds: number) => {
    const total = Math.max(0, Math.round(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  const playbackSrc = audio.url.includes('firebasestorage.googleapis.com')
    ? audio.url
    : `/api/r2/audio/${audio.storagePath}`;

  const handleDownload = async () => {
    if (!audioContext) {
        toast({ variant: 'destructive', title: 'Error', description: 'Audio context not available.' });
        return;
    }
    setIsDownloading(true);
    try {
      let fetchUrl = playbackSrc;
      if (playbackSrc.startsWith('/api/r2/audio/')) {
        const tokenRes = await fetch('/api/r2/playback-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storagePath: audio.storagePath }),
        });
        if (!tokenRes.ok) {
          throw new Error(`Token request failed: ${tokenRes.status}`);
        }
        const tokenData = await tokenRes.json();
        fetchUrl = tokenData.url;
      }

      const response = await fetch(fetchUrl);
       if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      const wavBlob = audioBufferToWav(audioBuffer);

      const a = document.createElement('a');
      a.href = URL.createObjectURL(wavBlob);
      a.download = `${audio.title.replace(/[^a-z0-9]/gi, '_')}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);

    } catch (error) {
        console.error('Download error:', error);
        toast({ variant: 'destructive', title: 'Download failed', description: 'Could not process audio for download.' });
    } finally {
        setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      if (audio.url.includes('firebasestorage.googleapis.com')) {
        const fileRef = ref(storage, audio.storagePath);
        await deleteObject(fileRef);
      } else {
        const idToken = user ? await user.getIdToken() : '';
        const response = await fetch('/api/r2/delete', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ storagePath: audio.storagePath, audioId: audio.id }),
        });

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.error || 'Failed to delete audio from R2.');
        }
      }

      await deleteDoc(doc(db, 'audio', audio.id));

      deleteAudioFromList(audio.id);
      toast({ title: 'Success', description: 'Audio whisper deleted.' });
    } catch (error) {
      console.error('Delete error:', error);
      toast({ variant: 'destructive', title: 'Delete failed', description: 'Could not delete audio.' });
    } finally {
      setIsDeleting(false);
    }
  };

  const isTruncated = audio.description.length > 100;
  const descriptionText = isTruncated && !isExpanded ? `${audio.description.substring(0, 100)}...` : audio.description;


  return (
    <Card className="flex flex-col bg-card/50">
      <CardHeader>
        <CardTitle>
          <Link href={`/audio/${audio.id}`} className="hover:text-accent hover:underline">
            {audio.title}
          </Link>
          {durationSeconds !== null && durationSeconds > 0 && (
            <span className="ml-2 text-base font-normal text-muted-foreground">
              ({formatDuration(durationSeconds)})
            </span>
          )}
        </CardTitle>
        {audio.username ? (
          <Link
            href={`/u/${encodeURIComponent(audio.username)}`}
            className="text-xs text-muted-foreground hover:text-accent hover:underline w-fit"
          >
            @{audio.username}
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">Anonymous</span>
        )}
        <CardDescription className="italic">
            {descriptionText}
            {isTruncated && (
                 <Button variant="link" className="p-0 h-auto ml-1 not-italic" onClick={() => setIsExpanded(!isExpanded)}>
                    {isExpanded ? 'See Less' : 'See More'}
                </Button>
            )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col flex-grow gap-4">
        <div className="flex flex-wrap gap-2 items-center">
            <Tag className="h-4 w-4 text-muted-foreground" />
            {audio.tags.map((tag) => (
              <Badge key={tag} variant="secondary">{tag}</Badge>
            ))}
        </div>
        <div className="mt-auto pt-4">
            <AudioPlayer
              src={playbackSrc}
              onDurationLoaded={(secs) => setDurationSeconds(secs)}
            />
        </div>
      </CardContent>
      {isAdmin && (
        <CardFooter className="p-3 pt-0 flex gap-2 justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="w-full" disabled={isDownloading}>
                {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Download
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={handleDownload}>
                <FileType className="mr-2 h-4 w-4" />
                <span>Download as WAV</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={isDeleting}>
                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete this audio whisper from the servers.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      )}
    </Card>
  );
}
