
'use server';

import { generateAudioTags } from '@/ai/flows/generate-audio-tags';
import type { GenerateAudioTagsInput } from '@/ai/flows/generate-audio-tags';
import { collection, getDocs, orderBy, query, doc, getDoc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { AudioData } from '@/components/audio-list';
import { headers } from 'next/headers';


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

export async function checkAndIncrementUploadCount(): Promise<{ success: boolean; error?: string }> {
  const UPLOAD_LIMIT = 10;
  const headersList = await headers();
  const ip = headersList.get('x-forwarded-for') || 'unknown';

  if (ip === 'unknown') {
    // Cannot determine IP, so we can't enforce the limit.
    // In a production app you might want to block this. For now, we'll allow it.
    return { success: true };
  }

  const uploadCountsRef = collection(db, 'uploadCounts');
  const userDocRef = doc(uploadCountsRef, ip);

  try {
    const docSnap = await getDoc(userDocRef);
    const today = new Date().toISOString().split('T')[0]; // Get YYYY-MM-DD

    if (docSnap.exists()) {
      const data = docSnap.data();
      const docDate = (data.lastUploadDate as Timestamp).toDate().toISOString().split('T')[0];

      if (docDate === today) {
        if (data.count >= UPLOAD_LIMIT) {
          return { success: false, error: 'You have reached the daily upload limit of 10 whispers.' };
        }
        await setDoc(userDocRef, { count: data.count + 1, lastUploadDate: serverTimestamp() }, { merge: true });
      } else {
        // First upload of a new day
        await setDoc(userDocRef, { count: 1, lastUploadDate: serverTimestamp() });
      }
    } else {
      // First upload ever for this IP
      await setDoc(userDocRef, { count: 1, lastUploadDate: serverTimestamp() });
    }
    return { success: true };
  } catch (error) {
    console.error('Error checking upload count:', error);
    // Fail open: if there's an error, allow the upload but log the issue.
    // For a stricter policy, you could return { success: false, ... }
    return { success: true };
  }
}
