
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from '@/hooks/use-auth';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
  themeColor: '#6d28d9',
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://audiojuicy.com'),
  title: 'AudioJuicy',
  description: 'Anonymous audio sharing and listening.',
  openGraph: {
    title: 'AudioJuicy',
    description: 'Anonymous audio sharing and listening.',
    siteName: 'AudioJuicy',
    type: 'website',
    images: ['/images/audiojuicy-logo.png'],
  },
  twitter: {
    card: 'summary',
    title: 'AudioJuicy',
    description: 'Anonymous audio sharing and listening.',
    images: ['/images/audiojuicy-logo.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} antialiased`}>
        <AuthProvider>
            {children}
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
