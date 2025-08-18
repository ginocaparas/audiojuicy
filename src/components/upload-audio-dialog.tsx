'use client';

import { useState, useRef, type ReactNode } from 'react';
import { Mic, StopCircle, UploadCloud, Loader2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { getAITags } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import type { AudioData } from '@/app/page';
import { encodeWAV } from '@/lib/wav-encoder';


interface UploadAudioDialogProps {
  children: ReactNode;
  addAudio: (audio: AudioData) => void;
}

type RecordingState = 'idle' | 'recording' | 'recorded' | 'uploading';


export function UploadAudioDialog({ children, addAudio }: UploadAudioDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const { toast } = useToast();

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options = { mimeType: 'audio/webm' };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        console.warn(`${options.mimeType} is not supported, falling back to default`);
        mediaRecorderRef.current = new MediaRecorder(stream);
      } else {
         mediaRecorderRef.current = new MediaRecorder(stream, options);
      }
      const chunks: Blob[] = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        chunks.push(event.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const webmBlob = new Blob(chunks, { type: 'audio/webm' });
        try {
            const arrayBuffer = await webmBlob.arrayBuffer();
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            const wavBlob = encodeWAV(audioBuffer);
            setAudioBlob(wavBlob);
            setAudioUrl(URL.createObjectURL(wavBlob));
            setRecordingState('recorded');
        } catch(e) {
            console.error('Failed to convert to WAV', e);
            toast({
                variant: 'destructive',
                title: 'Conversion Error',
                description: 'Could not convert audio to a playable format.',
              });
            setRecordingState('idle');
        } finally {
            stream.getTracks().forEach(track => track.stop()); // Stop mic access
        }
      };

      mediaRecorderRef.current.start();
      setRecordingState('recording');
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

  const blobToDataURL = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };
  
  const handleGenerateTags = async () => {
    if (!audioBlob || !description) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please record audio and write a description before generating tags.',
      });
      return;
    }
    setIsGeneratingTags(true);
    try {
      const audioDataUri = await blobToDataURL(audioBlob);
      const result = await getAITags({ audioDataUri, description });
      if (result.success && result.tags) {
        setTags([...new Set([...tags, ...result.tags])]); // Merge and deduplicate
        toast({ title: 'AI Tags Generated', description: 'New tags have been added.' });
      } else {
        throw new Error(result.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error generating AI tags:', error);
      toast({
        variant: 'destructive',
        title: 'AI Error',
        description: 'Failed to generate AI tags. Please try again.',
      });
    } finally {
      setIsGeneratingTags(false);
    }
  };

  const handleSubmit = async () => {
    if (!audioUrl || !title || !description) {
      toast({
          variant: 'destructive',
          title: 'Missing fields',
          description: 'Please fill out all fields and record audio.'
      });
      return;
    }
    setRecordingState('uploading');

    addAudio({
      id: new Date().toISOString(),
      title,
      description,
      tags,
      url: audioUrl,
    });
    
    // Reset form
    setTitle('');
    setDescription('');
    setTags([]);
    setNewTag('');
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingState('idle');
    setOpen(false);
    
    toast({
        title: 'Upload Successful',
        description: 'Your audio has been shared anonymously.'
    })
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setTags([]);
    setNewTag('');
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingState('idle');
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
        if (!isOpen) {
            if (audioUrl) {
                URL.revokeObjectURL(audioUrl);
            }
            resetForm();
        }
        setOpen(isOpen);
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Share an Audio Whisper</DialogTitle>
          <DialogDescription>
            Record and upload anonymously. Your recording will appear on the public feed.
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
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} className="col-span-3" placeholder="A short description..." />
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
                {recordingState === 'recorded' && audioUrl && (
                    <div className="w-full flex items-center gap-2">
                      <audio src={audioUrl} controls className="flex-1 rounded-md" />
                      <Button onClick={() => {
                          if (audioUrl) URL.revokeObjectURL(audioUrl);
                          setRecordingState('idle');
                          setAudioUrl(null);
                          setAudioBlob(null);
                      }} variant="ghost" size="sm">Record again</Button>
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
                  <Input
                      id="tags"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      placeholder="Type a tag and press Enter"
                      disabled={isGeneratingTags}
                  />
                  <Button
                      onClick={handleGenerateTags}
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      disabled={isGeneratingTags || !audioBlob || !description}
                  >
                      {isGeneratingTags ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                      Generate with AI
                  </Button>
              </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSubmit}
            disabled={recordingState !== 'recorded' || !title || !description}
          >
            {recordingState === 'uploading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}
            Upload Anonymously
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
