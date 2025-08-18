'use client';

import { useState, useRef, type ReactNode } from 'react';
import { Mic, StopCircle, UploadCloud, Loader2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { getAITags } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import type { AudioData } from '@/app/page';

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
  const streamRef = useRef<MediaStream | null>(null);
  const { toast } = useToast();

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

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setRecordingState('recorded');
        
        // Stop all tracks on the stream
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      };

      recorder.start();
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
        description: `Failed to generate AI tags. ${error instanceof Error ? error.message : ''}`.trim(),
      });
    } finally {
      setIsGeneratingTags(false);
    }
  };

  const handleSubmit = async () => {
    if (!audioUrl || !title || !description || !audioBlob) {
      toast({
          variant: 'destructive',
          title: 'Missing fields',
          description: 'Please fill out all fields and record audio.'
      });
      return;
    }
    setRecordingState('uploading');

    // The URL.createObjectURL is temporary. For a "real" app, you'd upload audioBlob to a server
    // and get back a persistent URL. For this demo, we'll just pass the blob URL.
    addAudio({
      id: new Date().toISOString(),
      title,
      description,
      tags,
      url: audioUrl, // This URL is temporary and will be revoked when the dialog closes
    });
    
    // Reset form and close dialog
    setOpen(false);
    
    toast({
        title: 'Upload Successful',
        description: 'Your audio has been shared anonymously.'
    })
  };

  const resetState = () => {
      if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
      }
      
      setTitle('');
      setDescription('');
      setTags([]);
      setNewTag('');
      setAudioBlob(null);
      setAudioUrl(null);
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
                {(recordingState === 'recorded' || recordingState === 'uploading') && audioUrl && (
                    <div className="w-full flex items-center gap-2">
                      <audio key={audioUrl} src={audioUrl} controls className="flex-1 rounded-md" />
                      <Button onClick={() => {
                          if (audioUrl) URL.revokeObjectURL(audioUrl);
                          setAudioUrl(null);
                          setAudioBlob(null);
                          setRecordingState('idle');
                      }} variant="ghost" size="sm" disabled={recordingState === 'uploading'}>Record again</Button>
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
