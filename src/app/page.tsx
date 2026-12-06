import { Header } from '@/components/header';
import { AudioList } from '@/components/audio-list';
import { getAnnouncement, getAudioList } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [initialAudioList, initialAnnouncement] = await Promise.all([
    getAudioList(),
    getAnnouncement(),
  ]);

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <main className="flex-1">
        <AudioList
          initialAudioList={initialAudioList}
          initialAnnouncement={initialAnnouncement}
        />
      </main>
      <footer className="py-6 px-4 md:px-6 border-t">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          <p>AudioJuicy - Share your voice, stay anonymous.</p>
          <p className="mt-1">All uploads are automatically deleted after 7 days.</p>
        </div>
      </footer>
    </div>
  );
}
