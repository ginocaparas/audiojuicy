import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AudioPlayer } from '@/components/audio-player';
import type { AudioData } from '@/app/page';
import { Tag } from 'lucide-react';

interface AudioCardProps {
  audio: AudioData;
}

export function AudioCard({ audio }: AudioCardProps) {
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
    </Card>
  );
}
