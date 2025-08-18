
import { Header } from '@/components/header';
import { AudioList } from '@/components/audio-list';
import type { AudioData } from '@/components/audio-list';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';


async function getAudio(): Promise<AudioData[]> {
    try {
        const audioCollection = collection(db, 'audio');
        const q = query(audioCollection, orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        const fetchedAudio = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt.toDate(),
        } as AudioData));
        return fetchedAudio;
    } catch (error) {
        console.error("Error fetching audio files:", error);
        return [];
    }
}


export default async function Home() {
  const initialAudioList = await getAudio();

  return (
    <div className="flex min-h-screen w-full flex-col">
      <Header />
      <main className="flex-1">
        <AudioList initialAudioList={initialAudioList} />
      </main>
      <footer className="py-6 px-4 md:px-6 border-t">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          <p>WhisperWaves - Share your voice, stay anonymous.</p>
          <p className="mt-1">All uploads are automatically deleted after 7 days.</p>
        </div>
      </footer>
    </div>
  );
}
