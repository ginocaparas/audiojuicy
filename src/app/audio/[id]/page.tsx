import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Tag } from 'lucide-react';
import { getAudioById } from '@/app/actions';
import { Header } from '@/components/header';
import { AudioPlayer } from '@/components/audio-player';
import { CopyShareLinkButton } from '@/components/copy-share-link-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

function formatDuration(seconds?: number) {
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const audio = await getAudioById(id);

  if (!audio) {
    return {
      title: 'Recording Not Found | AudioJuicy',
      description: 'This audio recording could not be found.',
    };
  }

  const formattedDuration = formatDuration(audio.durationSeconds);
  const uploader = audio.username ? `@${audio.username}` : 'Anonymous';
  const title = `${audio.title}${formattedDuration ? ` (${formattedDuration})` : ''}`;
  const description = audio.description
    ? `${audio.description} — by ${uploader}`
    : `Uploaded by ${uploader} on AudioJuicy`;
  const playbackSrc = audio.url.includes('firebasestorage.googleapis.com')
    ? audio.url
    : `/api/r2/audio/${audio.storagePath}`;

  return {
    title: `${title} | AudioJuicy`,
    description,
    openGraph: {
      title,
      description,
      url: `/audio/${audio.id}`,
      siteName: 'AudioJuicy',
      type: 'website',
      images: ['/images/audiojuicy-logo.png'],
      audio: [{ url: playbackSrc, type: 'audio/webm' }],
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: ['/images/audiojuicy-logo.png'],
    },
  };
}

export default async function AudioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const audio = await getAudioById(id);

  if (!audio) {
    notFound();
  }

  const formattedDuration = formatDuration(audio.durationSeconds);
  const playbackSrc = audio.url.includes('firebasestorage.googleapis.com')
    ? audio.url
    : `/api/r2/audio/${audio.storagePath}`;

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <main className="container mx-auto flex-1 px-4 py-8 md:px-6 max-w-2xl">
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" size="sm" className="-ml-2" asChild>
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
          <CopyShareLinkButton />
        </div>

        <Card className="bg-card/50">
          <CardHeader>
            <CardTitle className="text-2xl">
              {audio.title}
              {formattedDuration && (
                <span className="ml-2 text-lg font-normal text-muted-foreground">
                  ({formattedDuration})
                </span>
              )}
            </CardTitle>
            {audio.username ? (
              <Link
                href={`/u/${encodeURIComponent(audio.username)}`}
                className="text-sm text-muted-foreground hover:text-accent hover:underline w-fit"
              >
                @{audio.username}
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">Anonymous</span>
            )}
            <CardDescription className="italic pt-2 text-base">
              {audio.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              {audio.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
            <AudioPlayer src={playbackSrc} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
