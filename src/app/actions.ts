
'use server';

import { generateAudioTags } from '@/ai/flows/generate-audio-tags';
import type { GenerateAudioTagsInput } from '@/ai/flows/generate-audio-tags';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { AudioData } from '@/components/audio-list';

export async function getAITags(input: GenerateAudioTagsInput) {
  try {
    const result = await generateAudioTags(input);
    return { success: true, tags: result.tags };
  } catch (error) {
    console.error(error);
    return { success: false, error: 'Failed to generate tags.' };
  }
}


export async function getAudioList(): Promise<AudioData[]> {
    try {
        const audioCollection = collection(db, 'audio');
        const q = query(audioCollection, orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        const fetchedAudio = querySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                title: data.title,
                description: data.description,
                tags: data.tags,
                url: data.url,
                storagePath: data.storagePath,
                // Convert Firestore Timestamp to Date, then to ISO string
                createdAt: data.createdAt.toDate().toISOString(),
            };
        });
        return fetchedAudio;
    } catch (error) {
        console.error("Error fetching audio files:", error);
        return [];
    }
}
