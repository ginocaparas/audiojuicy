'use client';
import { useState } from 'react';
import { KeyRound, LogOut, Shield, UploadCloud, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UploadAudioDialog } from '@/components/upload-audio-dialog';
import { AuthDialog, ChangePasswordDialog } from '@/components/auth-dialog';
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

export function Header() {
  const { user, username, isAdmin, isPasswordUser, signOut } = useAuth();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Link href="/">
          <Image
            src="/images/audiojuicy-logo.png"
            alt="AudioJuicy Logo"
            width={150}
            height={50}
            data-ai-hint="logo brand"
          />
        </Link>
        <div className="flex items-center gap-3">
          {!user && (
            <AuthDialog>
              <Button
                variant="outline"
                className="border-primary bg-background text-foreground hover:bg-primary/20"
              >
                Login/Signup
              </Button>
            </AuthDialog>
          )}

          <UploadAudioDialog>
            <Button>
              <UploadCloud className="mr-2 h-5 w-5" />
              Record/Upload
            </Button>
          </UploadAudioDialog>

          {user && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.photoURL || ''} alt={username || 'User'} />
                      <AvatarFallback>
                        {username ? username[0].toUpperCase() : user.email ? user.email[0].toUpperCase() : <User />}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{username || user.displayName}</p>
                      <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile">
                      <User className="mr-2 h-4 w-4" />
                      <span>Profile</span>
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link href="/admin">
                        <Shield className="mr-2 h-4 w-4" />
                        <span>Admin Dashboard</span>
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {isPasswordUser && (
                    <DropdownMenuItem onClick={() => setChangePasswordOpen(true)}>
                      <KeyRound className="mr-2 h-4 w-4" />
                      <span>Change Password</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={signOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <ChangePasswordDialog
                open={changePasswordOpen}
                onOpenChange={setChangePasswordOpen}
              />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
