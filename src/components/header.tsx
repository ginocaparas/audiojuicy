
'use client';
import { LogOut, UploadCloud, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UploadAudioDialog } from '@/components/upload-audio-dialog';
import type { AudioData } from '@/app/page';
import Image from 'next/image';
import { useAuth } from '@/hooks/use-auth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Link from 'next/link';

interface HeaderProps {
  addAudio: (audio: AudioData) => void;
}

export function Header({ addAudio }: HeaderProps) {
  const { user, isAdmin, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Link href="/">
            <Image
            src="https://placehold.co/150x50.png"
            alt="AudioJuicy Logo"
            width={150}
            height={50}
            data-ai-hint="logo brand"
            />
        </Link>
        <div className="flex items-center gap-4">
            <UploadAudioDialog addAudio={addAudio}>
            <Button>
                <UploadCloud className="mr-2 h-5 w-5" />
                Upload
            </Button>
            </UploadAudioDialog>

            {user ? (
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                            <Avatar className="h-8 w-8">
                                <AvatarImage src={user.photoURL || ''} alt={user.displayName || 'User'} />
                                <AvatarFallback>
                                    {user.email ? user.email[0].toUpperCase() : <User />}
                                </AvatarFallback>
                            </Avatar>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56" align="end" forceMount>
                        <DropdownMenuLabel className="font-normal">
                            <div className="flex flex-col space-y-1">
                                <p className="text-sm font-medium leading-none">{user.displayName}</p>
                                <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={signOut}>
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Log out</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : (
                <Button asChild variant="secondary">
                    <Link href="/admin">Admin Login</Link>
                </Button>
            )}

        </div>
      </div>
    </header>
  );
}
