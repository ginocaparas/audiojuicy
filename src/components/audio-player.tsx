
'use client';

import { useState, useRef, useEffect, type FC } from 'react';
import { Play, Pause, Rewind, FastForward, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface AudioPlayerProps {
  src: string;
}

// Create a single, shared AudioContext
const audioContext = typeof window !== 'undefined' ? new window.AudioContext() : null;

export const AudioPlayer: FC<AudioPlayerProps> = ({ src }) => {
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const lastStartTime = useRef(0);
  const lastStartOffset = useRef(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Stop any existing playback and clear state
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch (e) { /* May already be stopped */ }
      sourceRef.current.disconnect();
    }
    if (intervalRef.current) {
        clearInterval(intervalRef.current);
    }
    setIsPlaying(false);
    setCurrentTime(0);
    lastStartOffset.current = 0;
    setIsLoading(true);

    if (!src || !audioContext) {
        setIsLoading(false);
        return;
    }

    const loadAudioData = async () => {
      try {
        const response = await fetch(src);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        // Use a new AudioContext for decoding if the shared one is suspended, to avoid issues.
        const context = audioContext.state === 'suspended' ? new (window.AudioContext || (window as any).webkitAudioContext)() : audioContext;
        const decodedData = await context.decodeAudioData(arrayBuffer);

        audioBufferRef.current = decodedData;
        setDuration(decodedData.duration);
        setIsLoading(false);
      } catch (error) {
        console.error("Audio player error: Failed to fetch or decode audio data.", error);
        setIsLoading(false);
      }
    };
    
    loadAudioData();

    return () => {
      // Cleanup on component unmount or src change
      if (sourceRef.current) {
        try {
            sourceRef.current.stop();
        } catch (e) {
            // may already be stopped
        }
        sourceRef.current.disconnect();
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [src]);

  const startTimer = () => {
      if(intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
          if(audioContext) {
              const elapsedTime = audioContext.currentTime - lastStartTime.current;
              const newCurrentTime = lastStartOffset.current + elapsedTime;
              if (newCurrentTime < duration) {
                  setCurrentTime(newCurrentTime);
              } else {
                  setCurrentTime(duration);
                  setIsPlaying(false);
                  lastStartOffset.current = 0;
                  if(intervalRef.current) clearInterval(intervalRef.current);
              }
          }
      }, 100);
  }

  const play = (offset = lastStartOffset.current) => {
    if (!audioBufferRef.current || !audioContext) return;
    if (sourceRef.current) {
        try {
          sourceRef.current.stop();
        } catch (e) {}
    }

    sourceRef.current = audioContext.createBufferSource();
    sourceRef.current.buffer = audioBufferRef.current;
    sourceRef.current.connect(audioContext.destination);
    
    const cappedOffset = Math.max(0, Math.min(offset, duration));
    sourceRef.current.start(0, cappedOffset);
    
    lastStartTime.current = audioContext.currentTime;
    lastStartOffset.current = cappedOffset;
    
    setIsPlaying(true);
    startTimer();
    
    sourceRef.current.onended = () => {
      const isStillPlaying = audioContext.currentTime - lastStartTime.current < duration - lastStartOffset.current;
      if (!isStillPlaying) {
        setIsPlaying(false);
        setCurrentTime(0);
        lastStartOffset.current = 0;
        if (intervalRef.current) clearInterval(intervalRef.current);
      }
    };
  };

  const pause = () => {
    if (!sourceRef.current || !audioContext) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    
    const elapsedTime = audioContext.currentTime - lastStartTime.current;
    lastStartOffset.current += elapsedTime;
    
    try {
        sourceRef.current.stop();
    } catch(e) {}

    setIsPlaying(false);
  };
  
  const togglePlayPause = () => {
    if (isLoading || !audioBufferRef.current) return;
    
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            if (isPlaying) {
                pause();
            } else {
                if (lastStartOffset.current >= duration) {
                    lastStartOffset.current = 0;
                    setCurrentTime(0);
                }
                play();
            }
        });
    } else {
       if (isPlaying) {
          pause();
        } else {
          if (lastStartOffset.current >= duration) {
            lastStartOffset.current = 0;
            setCurrentTime(0);
          }
          play();
        }
    }
  };

  const handleTimeSeek = (value: number[]) => {
    if (!audioBufferRef.current || isNaN(value[0])) return;
    const seekTime = value[0];
    setCurrentTime(seekTime);
    lastStartOffset.current = seekTime;
    if (isPlaying) {
        play(seekTime);
    }
  };
  
  const handleSkip = (amount: number) => {
    if (!audioBufferRef.current) return;
    const newTime = currentTime + amount;
    const clampedTime = Math.max(0, Math.min(duration, newTime));
    setCurrentTime(clampedTime);
    lastStartOffset.current = clampedTime;
    if (isPlaying) {
      play(clampedTime);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time) || time <= 0) return '00:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex w-full flex-col gap-2 rounded-lg bg-background p-3">
      <div className="flex items-center justify-center gap-2">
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
       <div className="flex flex-1 items-center gap-2">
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
  );
};
