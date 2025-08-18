
'use client';
import { Header } from '@/components/header';
import { AudioList } from '@/components/audio-list';
import { useState } from 'react';
import type { AudioData } from '@/components/audio-list';


export default function Home() {
  const [audioList, setAudioList] = useState<AudioData[]>([]);

  const addAudio = (newAudio: AudioData) => {
    setAudioList(prevList => [newAudio, ...prevList]);
  };

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header addAudio={addAudio} />
      <main className="flex-1">
        <AudioList audioList={audioList} setAudioList={setAudioList} />
      </main>
      <footer className="py-6 px-4 md:px-6 border-t">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          <p>AudioJuicy - Share your voice, stay anonymous.</p>
          <p className="mt-1">All uploads are automatically deleted after 7 days.</p>
        </div>
      </footer>
    </div>
  );
}
