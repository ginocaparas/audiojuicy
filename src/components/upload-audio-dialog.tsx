
'use client';

import { useState, useRef, type ReactNode } from 'react';
import { Mic, StopCircle, UploadCloud, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DialogTrigger } from '@radix-ui/react-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import type { AudioData } from '@/components/audio-list';
import { db } from '@/lib/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { checkAndIncrementUploadCount } from '@/app/actions';
import { Progress } from '@/components/ui/progress';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';


interface UploadAudioDialogProps {
  children: ReactNode;
}

type RecordingState = 'idle' | 'recording' | 'recorded' | 'uploading' | 'success';

const RECORDING_LIMIT_MS = 5 * 60 * 1000; // 5 minutes
const URL_REGEX = /(((https?:\/\/)|(www\.))[^\s]+)/g;

export function UploadAudioDialog({ children }: UploadAudioDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { user, username } = useAuth();
  
  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setDescription(value);
    if (URL_REGEX.test(value)) {
        setDescriptionError('URLs are not allowed in the description.');
    } else {
        setDescriptionError('');
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const options = { mimeType: 'audio/webm' };
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      const chunks: Blob[] = [];
      
      setTags([]);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (recordingTimeoutRef.current) {
            clearTimeout(recordingTimeoutRef.current);
            recordingTimeoutRef.current = null;
        }
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        setRecordingState('recorded');
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;

        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
          setDurationSeconds(Math.round(decoded.duration));
          await ctx.close().catch(() => {});
        } catch {
          setDurationSeconds(0);
        }
      };

      recorder.start();
      setRecordingState('recording');

      recordingTimeoutRef.current = setTimeout(() => {
        toast({
            title: 'Recording Limit Reached',
            description: 'Recording automatically stopped after 5 minutes.'
        });
        stopRecording();
      }, RECORDING_LIMIT_MS);

    } catch (error) {
      console.error('Error accessing microphone:', error);
      toast({
        variant: 'destructive',
        title: 'Microphone Error',
        description: 'Could not access microphone. Please check your browser permissions.',
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recordingState === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && newTag.trim() !== '') {
      e.preventDefault();
      if (tags.length < 10) {
        setTags([...tags, newTag.trim()]);
      }
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };
  
  const handleSubmit = async () => {
    if (!audioBlob || !title || !description || tags.length === 0 || descriptionError) {
      toast({
          variant: 'destructive',
          title: 'Missing or invalid fields',
          description: 'Please fill out all fields, add at least one tag, and ensure the description contains no URLs.'
      });
      return;
    }

    setRecordingState('uploading');
    setUploadProgress(0);

    // Only check the limit for anonymous users
    if (!user) {
        const limitCheck = await checkAndIncrementUploadCount();
        if (!limitCheck.success) {
            toast({
                variant: 'destructive',
                title: 'Upload Limit Reached',
                description: limitCheck.error,
            });
            setRecordingState('recorded');
            return;
        }
    }
    
    const uploadableBlob = new Blob([audioBlob], { type: 'audio/webm' });

    try {
      const presignResponse = await fetch('/api/r2/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType: 'audio/webm',
          fileSize: uploadableBlob.size,
        }),
      });

      if (!presignResponse.ok) {
        const errBody = await presignResponse.json().catch(() => ({}));
        throw new Error(errBody.error || 'Failed to prepare upload.');
      }

      const { uploadUrl, publicUrl, storagePath } = await presignResponse.json();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', 'audio/webm');
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            setUploadProgress((event.loaded / event.total) * 100);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error('Network error during upload.'));
        xhr.send(uploadableBlob);
      });

      const ownerPayload = user
        ? {
            userId: user.uid,
            username: username || user.displayName || user.email?.split('@')[0] || 'User',
          }
        : {};

      const docRef = await addDoc(collection(db, 'audio'), {
        title,
        description,
        tags,
        url: publicUrl,
        storagePath,
        durationSeconds,
        ...ownerPayload,
        createdAt: serverTimestamp(),
      });

      window.dispatchEvent(
        new CustomEvent('audio:uploaded', {
          detail: {
            id: docRef.id,
            title,
            description,
            tags,
            url: publicUrl,
            storagePath,
            durationSeconds,
            ...ownerPayload,
            createdAt: new Date().toISOString(),
          },
        })
      );

      setRecordingState('success');
      toast({
        title: 'Upload Successful',
        description: 'Your audio has been shared.',
      });
      router.refresh();
      setTimeout(() => {
        setOpen(false);
      }, 1000);
    } catch (error) {
      console.error('Upload error', error);
      const message = error instanceof Error ? error.message : 'Could not upload your audio to the server.';
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: message,
      });
      setRecordingState('recorded');
    }
  };

  const resetState = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
      }
      if (recordingTimeoutRef.current) {
        clearTimeout(recordingTimeoutRef.current);
        recordingTimeoutRef.current = null;
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      
      setTitle('');
      setDescription('');
      setDescriptionError('');
      setTags([]);
      setNewTag('');
      setAudioUrl(null);
      setAudioBlob(null);
      setDurationSeconds(0);
      setRecordingState('idle');
      setUploadProgress(0);
      mediaRecorderRef.current = null;
  }
  
  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) {
            resetState();
        }
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="sm:max-w-[480px]"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Share an AudioJuicy Whisper</DialogTitle>
          <DialogDescription>
            Record and upload anonymously. Your recording will appear on the public feed. Max 5 mins.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <p className="text-xs italic text-muted-foreground">
            Currently logged in as {user ? (username || user.displayName || 'user') : 'anonymous'}
          </p>
          <div className="flex items-center gap-2">
            {recordingState === 'idle' && (
              <Button onClick={startRecording} variant="outline" className="w-full">
                <Mic className="mr-2 h-4 w-4" /> Start Recording
              </Button>
            )}
            {recordingState === 'recording' && (
              <Button onClick={stopRecording} variant="destructive" className="w-full animate-pulse">
                <StopCircle className="mr-2 h-4 w-4" /> Stop Recording
              </Button>
            )}
            {(recordingState !== 'idle' && recordingState !== 'recording') && audioUrl && (
              <div className="w-full flex flex-col items-center gap-2">
                <audio key={audioUrl} src={audioUrl} controls className="w-full rounded-md" />
                <Button
                  onClick={() => {
                    setAudioUrl(null);
                    setAudioBlob(null);
                    setRecordingState('idle');
                  }}
                  variant="ghost"
                  size="sm"
                  disabled={recordingState === 'uploading'}
                  className="w-full"
                >
                  Record again
                </Button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="title" className="text-right">
              Title
            </Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="col-span-3" placeholder="Title for your audio" disabled={recordingState === 'uploading'} />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="description" className="text-right">
              Description
            </Label>
            <div className="col-span-3">
              <Textarea 
                id="description" 
                value={description} 
                onChange={handleDescriptionChange}
                className="col-span-3" 
                placeholder="A short description..."
                maxLength={500}
                disabled={recordingState === 'uploading'}
               />
              {descriptionError && <p className="text-xs text-destructive mt-1">{descriptionError}</p>}
             </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="tags" className="text-right">
                  Tags
              </Label>
              <div className="col-span-3">
                  <div className="flex flex-wrap gap-2 mb-2">
                      {tags.map(tag => (
                          <Badge key={tag} variant="secondary" className={recordingState !== 'uploading' ? "cursor-pointer" : ""} onClick={() => recordingState !== 'uploading' && removeTag(tag)}>
                              {tag} {recordingState !== 'uploading' && <>&times;</>}
                          </Badge>
                      ))}
                  </div>
                  <Input
                      id="tags"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      placeholder="Type a tag and press Enter"
                      disabled={recordingState === 'uploading'}
                  />
              </div>
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {recordingState === 'uploading' && (
            <div className="w-full">
                <Progress value={uploadProgress} className="w-full" />
                <p className="text-sm text-muted-foreground mt-2 text-center">Uploading... {Math.round(uploadProgress)}%</p>
            </div>
          )}
          <div className="flex w-full justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={recordingState === 'uploading'}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={recordingState === 'idle' || recordingState === 'recording' || recordingState === 'uploading' || !title || !description || tags.length === 0 || !!descriptionError}
            >
              {recordingState === 'uploading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}
              { user ? 'Upload' : 'Upload Anonymously' }
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
