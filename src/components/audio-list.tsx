
'use client';

import { useState, useMemo, useEffect, useTransition } from 'react';
import { AudioCard } from '@/components/audio-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, RefreshCw, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import { getAudioList } from '@/app/actions';

export interface AudioData {
  id: string;
  title: string;
  description: string;
  tags: string[];
  url: string;
  storagePath: string;
  durationSeconds?: number;
  userId?: string;
  username?: string;
  createdAt: any;
}

interface AudioListProps {
    initialAudioList: AudioData[];
}

export function AudioList({ initialAudioList }: AudioListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [audioList, setAudioList] = useState(initialAudioList.map(a => ({...a, createdAt: new Date(a.createdAt)})));
  const [isLoading, setIsLoading] = useState(initialAudioList === null);
  const [isRefreshing, startRefreshTransition] = useTransition();

  useEffect(() => {
    if (initialAudioList !== null) {
      setAudioList(initialAudioList.map(a => ({...a, createdAt: new Date(a.createdAt)})));
      setIsLoading(false);
    }
  }, [initialAudioList]);

  useEffect(() => {
    const handleAudioUploaded = (event: Event) => {
      const customEvent = event as CustomEvent<AudioData>;
      const newAudio = customEvent.detail;
      if (!newAudio?.id) return;
      setAudioList((prevList) => {
        if (prevList.some((item) => item.id === newAudio.id)) {
          return prevList;
        }
        return [{ ...newAudio, createdAt: new Date(newAudio.createdAt) }, ...prevList];
      });
    };

    window.addEventListener('audio:uploaded', handleAudioUploaded);
    return () => window.removeEventListener('audio:uploaded', handleAudioUploaded);
  }, []);
  
  const addAudio = (newAudio: AudioData) => {
    setAudioList(prevList => [{...newAudio, createdAt: new Date(newAudio.createdAt)}, ...prevList]);
  };

  const deleteAudioFromList = (id: string) => {
    setAudioList(prevList => prevList.filter(audio => audio.id !== id));
  };
  
  const handleRefresh = () => {
    startRefreshTransition(async () => {
        const refreshedList = await getAudioList();
        setAudioList(refreshedList.map(a => ({...a, createdAt: new Date(a.createdAt)})));
    });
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
    <div className="container mx-auto px-4 md:px-6 py-8">
      <div className="mb-8 max-w-2xl mx-auto flex gap-2">
        <div className="relative flex-grow">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by title, description, or tag..."
            className="w-full pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button onClick={handleRefresh} variant="outline" size="icon" disabled={isRefreshing}>
            {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span className="sr-only">Refresh</span>
        </Button>
      </div>
      {isLoading ? (
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
         </div>
      ) : filteredAudioList.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAudioList.map(audio => (
            <AudioCard key={audio.id} audio={audio} deleteAudioFromList={deleteAudioFromList} />
          ))}
        </div>
      ) : (
         <div className="text-center py-16">
             <div className="inline-block rounded-full p-4">
                 <Image src="/images/girl01b.png" alt="Shhh" width={128} height={128} className="rounded-full" data-ai-hint="sound wave" />
             </div>
             <h2 className="mt-6 text-2xl font-semibold">No Whispers Found</h2>
             <p className="mt-2 text-muted-foreground">
                It's quiet in here. Be the first to upload an AudioJuicy whisper.
             </p>
        </div>
      )}
    </div>
  );
}


function CardSkeleton() {
  return (
    <div className="flex flex-col space-y-3 p-4 border rounded-lg shadow-sm">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-full" />
        <div className="space-y-2">
            <Skeleton className="h-4 w-[150px]" />
            <Skeleton className="h-4 w-[100px]" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-[90%]" />
      <div className="flex items-center gap-2 pt-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
    </div>
  )
}
