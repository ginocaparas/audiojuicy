'use client';

import { useState, useMemo } from 'react';
import { Header } from '@/components/header';
import { AudioCard } from '@/components/audio-card';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import Image from 'next/image';

export interface AudioData {
  id: string;
  title: string;
  description: string;
  tags: string[];
  url: string;
}

const DUMMY_AUDIO_DATA: AudioData[] = [
  {
    id: '1',
    title: 'Late Night Reflections',
    description: 'Just some thoughts under the city lights. A bit of synthwave in the background.',
    tags: ['reflection', 'night', 'synthwave', 'thoughts', 'city'],
    url: 'https://storage.googleapis.com/stord-424800-240502-bfde-assets/misc/placeholder-audio-1.mp3'
  },
  {
    id: '2',
    title: 'Ocean Waves',
    description: 'Relaxing sounds of the ocean. Recorded this morning.',
    tags: ['ocean', 'waves', 'relaxing', 'nature', 'asmr'],
    url: 'https://storage.googleapis.com/stord-424800-240502-bfde-assets/misc/placeholder-audio-2.mp3'
  },
  {
    id: '3',
    title: 'My Cat Purring',
    description: 'For all the cat lovers out there. This is my cat, Mittens, purring loudly.',
    tags: ['cat', 'purring', 'cute', 'animals', 'relaxing'],
    url: 'https://storage.googleapis.com/stord-424800-240502-bfde-assets/misc/placeholder-audio-3.mp3'
  }
];

export default function Home() {
  const [audioList, setAudioList] = useState<AudioData[]>(DUMMY_AUDIO_DATA);
  const [searchTerm, setSearchTerm] = useState('');

  const addAudio = (newAudio: AudioData) => {
    setAudioList(prevList => [newAudio, ...prevList]);
  };

  const filteredAudioList = useMemo(() => {
    if (!searchTerm) return audioList;
    const lowercasedFilter = searchTerm.toLowerCase();
    return audioList.filter(audio =>
      audio.title.toLowerCase().includes(lowercasedFilter) ||
      audio.description.toLowerCase().includes(lowercasedFilter) ||
      audio.tags.some(tag => tag.toLowerCase().includes(lowercasedFilter))
    );
  }, [searchTerm, audioList]);

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header addAudio={addAudio} />
      <main className="flex-1">
        <div className="container mx-auto px-4 md:px-6 py-8">
          <div className="mb-8 max-w-2xl mx-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by title, description, or tag..."
                className="w-full pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          {filteredAudioList.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAudioList.map(audio => (
                <AudioCard key={audio.id} audio={audio} />
              ))}
            </div>
          ) : (
             <div className="text-center py-16">
                 <div className="inline-block bg-muted rounded-full p-4">
                     <Image src="https://placehold.co/128x128.png" alt="A microphone icon" width={128} height={128} className="opacity-50 rounded-full" data-ai-hint="microphone empty" />
                 </div>
                 <h2 className="mt-6 text-2xl font-semibold">No Whispers Found</h2>
                 <p className="mt-2 text-muted-foreground">
                    Your search for "{searchTerm}" didn't return any results. Try a different keyword.
                 </p>
            </div>
          )}
        </div>
      </main>
      <footer className="py-6 px-4 md:px-6 border-t">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          WhisperWaves - Share your voice, stay anonymous.
        </div>
      </footer>
    </div>
  );
}
