'use client';

import { useState, useRef, useEffect, type FC } from 'react';
import { Play, Pause, Rewind, FastForward, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface AudioPlayerProps {
  src: string;
}

export const AudioPlayer: FC<AudioPlayerProps> = ({ src }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      // Reset state for new source
      setIsLoading(true);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      
      // Explicitly set src and load it
      audio.src = src;
      audio.load();
    }
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(isFinite(audio.duration) ? audio.duration : 0);
      setIsLoading(false);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
    };
    
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const handleError = (e: Event) => {
      console.error("Audio player error", e);
      setIsLoading(false);
    };


    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);


    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, []); // This effect should only run once to attach event listeners

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio || isLoading) return;

    if (isPlaying) {
      audio.pause();
    } else {
       audio.play().catch(e => console.error("Playback failed", e));
    }
  };

  const handleTimeSeek = (value: number[]) => {
    const audio = audioRef.current;
    if (!audio || isNaN(value[0])) return;
    audio.currentTime = value[0];
    setCurrentTime(value[0]);
  };
  
  const handleSkip = (amount: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newTime = audio.currentTime + amount;
    audio.currentTime = Math.max(0, Math.min(duration, newTime));
  };

  const formatTime = (time: number) => {
    if (isNaN(time) || time === 0) return '00:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex w-full flex-col gap-2 rounded-lg bg-background p-3">
      <audio ref={audioRef} preload="metadata" />
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => handleSkip(-10)} disabled={isLoading}>
                <Rewind className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={togglePlayPause} className="h-12 w-12 bg-accent/20 hover:bg-accent/30 rounded-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="h-6 w-6 text-accent animate-spin" /> : (isPlaying ? <Pause className="h-6 w-6 text-accent" /> : <Play className="h-6 w-6 text-accent" />) }
            </Button>
            <Button variant="ghost" size="icon" onClick={() => handleSkip(10)} disabled={isLoading}>
                <FastForward className="h-5 w-5" />
            </Button>
        </div>
        <div className="flex-1 flex items-center gap-2">
            <span className="text-xs text-muted-foreground w-12 text-center">{formatTime(currentTime)}</span>
            <Slider
                value={[currentTime]}
                max={duration || 1}
                step={0.1}
                onValueChange={handleTimeSeek}
                className="w-full"
                disabled={isLoading || !isFinite(duration)}
            />
            <span className="text-xs text-muted-foreground w-12 text-center">{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
};
