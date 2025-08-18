import { UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UploadAudioDialog } from '@/components/upload-audio-dialog';
import type { AudioData } from '@/app/page';

interface HeaderProps {
  addAudio: (audio: AudioData) => void;
}

export function Header({ addAudio }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <h1 className="text-2xl font-bold text-primary">WhisperWaves</h1>
        <UploadAudioDialog addAudio={addAudio}>
          <Button>
            <UploadCloud className="mr-2 h-5 w-5" />
            Upload
          </Button>
        </UploadAudioDialog>
      </div>
    </header>
  );
}
