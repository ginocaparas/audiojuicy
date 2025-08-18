
'use client';

import { useState, useRef, type ReactNode, useEffect } from 'react';
import { Mic, StopCircle, UploadCloud, Loader2, Wand2 } from 'lucide-react';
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
import { getAITags } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import type { AudioData } from '@/app/page';
import { storage, db } from '@/lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';


interface UploadAudioDialogProps {
  children: ReactNode;
  addAudio: (audio: AudioData) => void;
}

type RecordingState = 'idle' | 'recording' | 'recorded' | 'uploading';

const blobToDataURL = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.error) {
        reject(reader.error);
      } else {
        resolve(reader.result as string);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const RECORDING_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const URL_REGEX = /(((https?:\/\/)|(www\.))[^\s]+)/g;

export function UploadAudioDialog({ children, addAudio }: UploadAudioDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDataUri, setAudioDataUri] = useState<string | null>(null);
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  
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
        setAudioBlob(blob);
        try {
            const dataUri = await blobToDataURL(blob);
            setAudioDataUri(dataUri);
            setRecordingState('recorded');
        } catch (error) {
            console.error('Failed to convert blob to Data URL', error);
            toast({
                variant: 'destructive',
                title: 'Recording Error',
                description: 'Could not process the recorded audio.',
            });
        } finally {
            streamRef.current?.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
      };

      recorder.start();
      setRecordingState('recording');

      recordingTimeoutRef.current = setTimeout(() => {
        toast({
            title: 'Recording Limit Reached',
            description: 'Recording automatically stopped after 15 minutes.'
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
      setTags([...tags, newTag.trim()]);
      setNewTag('');
    }
  };
  
  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };
  
  const handleGenerateTags = async () => {
    if (!audioDataUri || !description) {
      return;
    }
    setIsGeneratingTags(true);
    try {
      const result = await getAITags({ audioDataUri, description });
      if (result.success && result.tags) {
        setTags((prevTags) => [...new Set([...prevTags, ...result.tags!])]);
        toast({ title: 'AI Tags Generated', description: 'New tags have been added.' });
      } else {
        throw new Error(result.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error generating AI tags:', error);
      toast({
        variant: 'destructive',
        title: 'AI Error',
        description: `Failed to generate AI tags. ${error instanceof Error ? error.message : ''}`.trim(),
      });
    } finally {
      setIsGeneratingTags(false);
    }
  };

  useEffect(() => {
    if(recordingState === 'recorded' && audioDataUri && description) {
        handleGenerateTags();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingState, audioDataUri, description]);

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

    try {
      const storagePath = `audio/${new Date().toISOString()}.webm`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, audioBlob);
      const downloadURL = await getDownloadURL(storageRef);

      const docRef = await addDoc(collection(db, 'audio'), {
        title,
        description,
        tags,
        url: downloadURL,
        storagePath,
        createdAt: serverTimestamp(),
      });

      addAudio({
        id: docRef.id,
        title,
        description,
        tags,
        url: downloadURL,
        storagePath,
        createdAt: new Date(),
      });
      
      setOpen(false);
      
      toast({
          title: 'Upload Successful',
          description: 'Your audio has been shared anonymously.'
      })
    } catch (error) {
        setRecordingState('recorded');
        console.error('Upload error', error);
        toast({
            variant: 'destructive',
            title: 'Upload Failed',
            description: 'Could not upload your audio to the server. Please try again.',
        });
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
      
      setTitle('');
      setDescription('');
      setDescriptionError('');
      setTags([]);
      setNewTag('');
      setAudioDataUri(null);
      setAudioBlob(null);
      setRecordingState('idle');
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
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Share an Audio Whisper</DialogTitle>
          <DialogDescription>
            Record and upload anonymously. Your recording will appear on the public feed. Max 15 mins.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="title" className="text-right">
              Title
            </Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="col-span-3" placeholder="Title for your audio" />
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
               />
              {descriptionError && <p className="text-xs text-destructive mt-1">{descriptionError}</p>}
             </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">
              Record
            </Label>
            <div className="col-span-3 flex items-center gap-2">
                {recordingState === 'idle' && (
                    <Button onClick={startRecording} variant="outline" className="flex-1">
                        <Mic className="mr-2 h-4 w-4" /> Start Recording
                    </Button>
                )}
                {recordingState === 'recording' && (
                    <Button onClick={stopRecording} variant="destructive" className="flex-1 animate-pulse">
                        <StopCircle className="mr-2 h-4 w-4" /> Stop Recording
                    </Button>
                )}
                {(recordingState === 'recorded' || recordingState === 'uploading') && audioDataUri && (
                  <div className="w-full flex flex-col items-center gap-2">
                    <audio key={audioDataUri} src={audioDataUri} controls className="w-full rounded-md" />
                    <Button onClick={() => {
                        setAudioDataUri(null);
                        setAudioBlob(null);
                        setRecordingState('idle');
                    }} variant="ghost" size="sm" disabled={recordingState === 'uploading'} className="w-full">Record again</Button>
                  </div>
                )}
            </div>
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="tags" className="text-right">
                  Tags
              </Label>
              <div className="col-span-3">
                  <div className="flex flex-wrap gap-2 mb-2">
                      {tags.map(tag => (
                          <Badge key={tag} variant="secondary" className="cursor-pointer" onClick={() => removeTag(tag)}>
                              {tag} &times;
                          </Badge>
                      ))}
                  </div>
                   <div className="relative">
                    <Input
                        id="tags"
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        placeholder="Type a tag and press Enter"
                        disabled={isGeneratingTags}
                    />
                    {isGeneratingTags && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    AI will suggest tags automatically after recording and adding a description.
                  </p>
              </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSubmit}
            disabled={recordingState !== 'recorded' || !title || !description || tags.length === 0 || !!descriptionError}
          >
            {recordingState === 'uploading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}
            Upload Anonymously
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
