import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AudioPlayer } from '@/components/audio-player';
import type { AudioData } from '@/app/page';
import { Tag, Download, FileType, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { audioBufferToWav } from '@/lib/wav-encoder';

interface AudioCardProps {
  audio: AudioData;
}

const audioContext = typeof window !== 'undefined' ? new window.AudioContext() : null;

export function AudioCard({ audio }: AudioCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);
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
      const decodedData = await audioContext.decodeAudioData(arrayBuffer);
      const wavBlob = audioBufferToWav(decodedData);
      
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${audio.title.replace(/[^a-z0-9]/gi, '_')}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

    } catch (error) {
        console.error('Download error:', error);
        toast({ variant: 'destructive', title: 'Download failed', description: 'Could not process audio for download.' });
    } finally {
        setIsDownloading(false);
    }
  };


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
      <CardFooter className="p-3 pt-0">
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
      </CardFooter>
    </Card>
  );
}
