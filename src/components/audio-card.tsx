
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AudioPlayer } from '@/components/audio-player';
import type { AudioData } from '@/app/page';
import { Tag, Download, FileType, Loader2, Trash2 } from 'lucide-react';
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
import { storage } from '@/lib/firebase';
import { ref, deleteObject } from 'firebase/storage';
import { audioBufferToWav } from '@/lib/wav-encoder';

interface AudioCardProps {
  audio: AudioData;
  deleteAudioFromList: (id: string) => void;
}

const audioContext = typeof window !== 'undefined' ? new window.AudioContext() : null;

export function AudioCard({ audio, deleteAudioFromList }: AudioCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  const handleDownload = async () => {
    if (!audioContext) {
        toast({ variant: 'destructive', title: 'Error', description: 'Audio context not available.' });
        return;
    }
    setIsDownloading(true);
    try {
      const response = await fetch(audio.url);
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
        const fileRef = ref(storage, audio.id);
        await deleteObject(fileRef);
        deleteAudioFromList(audio.id);
        toast({ title: 'Success', description: 'Audio whisper deleted.' });
    } catch(error) {
        console.error("Delete error:", error);
        toast({ variant: 'destructive', title: 'Delete failed', description: 'Could not delete audio from server.' });
        setIsDeleting(false);
    }
  }


  return (
    <Card className="flex flex-col bg-card/50">
      <CardHeader>
        <CardTitle>{audio.title}</CardTitle>
        <CardDescription>{audio.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col flex-grow gap-4">
        <div className="flex flex-wrap gap-2 items-center">
            <Tag className="h-4 w-4 text-muted-foreground" />
            {audio.tags.map((tag) => (
              <Badge key={tag} variant="secondary">{tag}</Badge>
            ))}
        </div>
        <div className="mt-auto pt-4">
            <AudioPlayer src={audio.url} />
        </div>
      </CardContent>
      <CardFooter className="p-3 pt-0 flex gap-2">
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
    </Card>
  );
}
