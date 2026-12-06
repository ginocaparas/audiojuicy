'use client';

import { useState, useMemo, useEffect } from 'react';
import { AudioCard } from '@/components/audio-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Disc3, Megaphone, Search, UserRound } from 'lucide-react';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import type { AnnouncementData } from '@/app/actions';
import { sanitizeAnnouncementHtml } from '@/lib/sanitize-html';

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
  initialAnnouncement?: AnnouncementData | null;
}

const PAGE_SIZE = 6;

export function AudioList({ initialAudioList, initialAnnouncement = null }: AudioListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [audioList, setAudioList] = useState(
    initialAudioList.map((a) => ({ ...a, createdAt: new Date(a.createdAt) }))
  );
  const [isLoading, setIsLoading] = useState(initialAudioList === null);

  useEffect(() => {
    if (initialAudioList !== null) {
      setAudioList(initialAudioList.map((a) => ({ ...a, createdAt: new Date(a.createdAt) })));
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
      setCurrentPage(1);
    };

    window.addEventListener('audio:uploaded', handleAudioUploaded);
    return () => window.removeEventListener('audio:uploaded', handleAudioUploaded);
  }, []);

  const deleteAudioFromList = (id: string) => {
    setAudioList((prevList) => prevList.filter((audio) => audio.id !== id));
  };

  const filteredAudioList = useMemo(() => {
    if (!searchTerm) return audioList;
    const lowercasedFilter = searchTerm.toLowerCase();
    return audioList.filter(
      (audio) =>
        audio.title.toLowerCase().includes(lowercasedFilter) ||
        audio.description.toLowerCase().includes(lowercasedFilter) ||
        audio.tags.some((tag) => tag.toLowerCase().includes(lowercasedFilter))
    );
  }, [searchTerm, audioList]);

  const totalPages = Math.max(1, Math.ceil(filteredAudioList.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAudioList = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAudioList.slice(start, start + PAGE_SIZE);
  }, [filteredAudioList, safePage]);

  const sanitizedAnnouncementHtml = useMemo(() => {
    if (!initialAnnouncement?.enabled || !initialAnnouncement.contentHtml) return '';
    return sanitizeAnnouncementHtml(initialAnnouncement.contentHtml);
  }, [initialAnnouncement]);

  return (
    <div className="container mx-auto px-4 md:px-6 py-8 space-y-10">
      <div className="max-w-2xl mx-auto">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by title, description, or tag..."
            className="w-full pl-10"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Announcement Banner */}
      {sanitizedAnnouncementHtml && (
        <div
          role="region"
          aria-label="Announcement"
          className="rounded-lg border-2 border-accent bg-[#3b0a24] p-4 text-white shadow-sm"
        >
          <div className="flex items-start gap-3">
            <Megaphone className="h-5 w-5 shrink-0 text-accent mt-0.5" />
            <div
              className="text-sm leading-relaxed text-white [&_a]:underline [&_a]:text-pink-200 hover:[&_a]:text-white [&_p]:mb-1 last:[&_p]:mb-0"
              dangerouslySetInnerHTML={{ __html: sanitizedAnnouncementHtml }}
            />
          </div>
        </div>
      )}

      {/* Latest Uploads */}
      <section aria-labelledby="latest-uploads-heading">
        <h2 id="latest-uploads-heading" className="text-2xl font-semibold tracking-tight mb-4">
          Latest Uploads
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : paginatedAudioList.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedAudioList.map((audio) => (
                <AudioCard key={audio.id} audio={audio} deleteAudioFromList={deleteAudioFromList} />
              ))}
            </div>

            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <span className="px-3 text-sm text-muted-foreground">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        ) : (
          <div className="text-center py-16">
            <div className="inline-block rounded-full p-4">
              <Image
                src="/images/girl01b.png"
                alt="Shhh"
                width={128}
                height={128}
                className="rounded-full"
                data-ai-hint="sound wave"
              />
            </div>
            <h3 className="mt-6 text-2xl font-semibold">No Whispers Found</h3>
            <p className="mt-2 text-muted-foreground">
              It&apos;s quiet in here. Be the first to upload an AudioJuicy whisper.
            </p>
          </div>
        )}
      </section>

      {/* Playlists (Coming Soon) */}
      <ComingSoonSection
        id="playlists-heading"
        title="Playlists"
        cardLabel="Playlist"
        icon={<Disc3 className="h-10 w-10 text-muted-foreground/60" />}
      />

      {/* Featured Users (Coming Soon) */}
      <ComingSoonSection
        id="featured-users-heading"
        title="Featured Users"
        cardLabel="Creator"
        icon={<UserRound className="h-10 w-10 text-muted-foreground/60" />}
      />
    </div>
  );
}

function ComingSoonSection({
  id,
  title,
  cardLabel,
  icon,
}: {
  id: string;
  title: string;
  cardLabel: string;
  icon: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-semibold tracking-tight mb-4">
        {title}
      </h2>
      <div className="relative overflow-hidden rounded-xl">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 opacity-35 brightness-75 pointer-events-none select-none">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex h-64 flex-col justify-between rounded-lg border bg-card/70 p-4"
            >
              <div className="flex flex-1 items-center justify-center rounded-md bg-muted/40">
                {icon}
              </div>
              <div className="mt-3 space-y-2">
                <div className="h-4 w-3/4 rounded bg-muted/60" />
                <div className="h-3 w-1/2 rounded bg-muted/40" />
                <span className="sr-only">{cardLabel}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="rounded-full border border-accent/40 bg-background/85 px-6 py-2.5 text-lg font-bold tracking-wide text-foreground shadow-lg backdrop-blur-sm">
            Coming Soon!
          </div>
        </div>
      </div>
    </section>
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
  );
}
