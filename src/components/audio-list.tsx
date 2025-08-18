
'use client';

import { useState, useMemo, useEffect } from 'react';
import { AudioCard } from '@/components/audio-card';
import { Input } from '@/components/ui/input';
import { Search, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';


export interface AudioData {
  id: string;
  title: string;
  description: string;
  tags: string[];
  url: string;
  storagePath: string;
  createdAt: any;
}

interface AudioListProps {
    audioList: AudioData[];
    setAudioList: React.Dispatch<React.SetStateAction<AudioData[]>>;
}

export function AudioList({ audioList, setAudioList }: AudioListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAudio = async () => {
        setIsLoading(true);
        try {
            const audioCollection = collection(db, 'audio');
            const q = query(audioCollection, orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);
            const fetchedAudio = querySnapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data(),
              createdAt: doc.data().createdAt.toDate(),
            } as AudioData));
            setAudioList(fetchedAudio);
          } catch (error) {
            console.error("Error fetching audio files:", error);
          } finally {
              setIsLoading(false);
          }
    }
    fetchAudio();
  }, [setAudioList]);

  
  const deleteAudioFromList = (id: string) => {
    setAudioList(prevList => prevList.filter(audio => audio.id !== id));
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
             <div className="inline-block bg-muted rounded-full p-4">
                 <Image src="https://placehold.co/128x128.png" alt="A microphone icon" width={128} height={128} className="opacity-50 rounded-full" data-ai-hint="microphone empty" />
             </div>
             <h2 className="mt-6 text-2xl font-semibold">No Whispers Found</h2>
             <p className="mt-2 text-muted-foreground">
                It's quiet in here. Be the first to upload an audio whisper.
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
