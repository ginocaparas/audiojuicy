import { UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UploadAudioDialog } from '@/components/upload-audio-dialog';
import type { AudioData } from '@/app/page';
import Image from 'next/image';

interface HeaderProps {
  addAudio: (audio: AudioData) => void;
}

export function Header({ addAudio }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Image
          src="https://placehold.co/150x50.png"
          alt="AudioJuicy Logo"
          width={150}
          height={50}
          data-ai-hint="logo brand"
        />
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
