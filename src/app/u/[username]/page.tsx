'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, LayoutGrid, List as ListIcon, Loader2 } from 'lucide-react';
import { getAudioListByUsername } from '@/app/actions';
import type { AudioData } from '@/components/audio-list';
import { AudioPlayer } from '@/components/audio-player';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type ViewMode = 'grid' | 'list';

function formatDuration(seconds?: number) {
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function PublicUserPage() {
  const params = useParams<{ username: string }>();
  const decodedUsername = params?.username ? decodeURIComponent(params.username) : '';

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [uploads, setUploads] = useState<AudioData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!decodedUsername) return;
    let active = true;
    setIsLoading(true);
    getAudioListByUsername(decodedUsername)
      .then((list) => {
        if (active) setUploads(list);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [decodedUsername]);

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <main className="container mx-auto flex-1 px-4 py-8 md:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Button variant="ghost" size="sm" className="-ml-2 mb-1" asChild>
              <Link href="/">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Home
              </Link>
            </Button>
            <h1 className="text-2xl font-semibold tracking-tight">@{decodedUsername}</h1>
            <p className="text-sm text-muted-foreground">
              {uploads.length} {uploads.length === 1 ? 'recording' : 'recordings'}
            </p>
          </div>

          <div className="flex rounded-md border">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              onClick={() => setViewMode('list')}
              aria-label="List view"
            >
              <ListIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : uploads.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              No recordings found for @{decodedUsername}.
            </CardContent>
          </Card>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {uploads.map((item) => {
              const formatted = formatDuration(item.durationSeconds);
              const playbackSrc = item.url.includes('firebasestorage.googleapis.com')
                ? item.url
                : `/api/r2/audio/${item.storagePath}`;
              return (
                <Card key={item.id} className="flex flex-col bg-card/50">
                  <CardHeader>
                    <CardTitle>
                      {item.title}
                      {formatted && (
                        <span className="ml-2 text-base font-normal text-muted-foreground">
                          ({formatted})
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="italic">{item.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {item.tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    <AudioPlayer src={playbackSrc} />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {uploads.map((item) => {
              const formatted = formatDuration(item.durationSeconds);
              const playbackSrc = item.url.includes('firebasestorage.googleapis.com')
                ? item.url
                : `/api/r2/audio/${item.storagePath}`;
              return (
                <Card key={item.id} className="bg-card/50">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-semibold break-words">
                        {item.title}
                        {formatted && (
                          <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                            ({formatted})
                          </span>
                        )}
                      </p>
                      <p className="text-sm italic text-muted-foreground line-clamp-2">
                        {item.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="sm:w-80 shrink-0">
                      <AudioPlayer src={playbackSrc} />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
