
'use server';

import { cache } from 'react';
import { generateAudioTags } from '@/ai/flows/generate-audio-tags';
import type { GenerateAudioTagsInput } from '@/ai/flows/generate-audio-tags';
import { collection, getDocs, orderBy, query, limit, where, doc, getDoc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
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
        const q = query(audioCollection, orderBy('createdAt', 'desc'), limit(50));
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
                durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
                userId: typeof data.userId === 'string' ? data.userId : undefined,
                username: typeof data.username === 'string' ? data.username : undefined,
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

export async function getUserAudioList(userId: string): Promise<AudioData[]> {
    if (!userId) return [];
    try {
        const audioCollection = collection(db, 'audio');
        const q = query(audioCollection, where('userId', '==', userId));
        const querySnapshot = await getDocs(q);
        const fetchedAudio = querySnapshot.docs.map(docSnap => {
            const data = docSnap.data();
            return {
                id: docSnap.id,
                title: data.title,
                description: data.description,
                tags: data.tags,
                url: data.url,
                storagePath: data.storagePath,
                durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
                userId: typeof data.userId === 'string' ? data.userId : undefined,
                username: typeof data.username === 'string' ? data.username : undefined,
                createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
        });
        return fetchedAudio.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
        console.error("Error fetching user audio files:", error);
        return [];
    }
}

export async function getAudioListByUsername(username: string): Promise<AudioData[]> {
    if (!username) return [];
    try {
        const audioCollection = collection(db, 'audio');
        const q = query(audioCollection, where('username', '==', username));
        const querySnapshot = await getDocs(q);
        const fetchedAudio = querySnapshot.docs.map(docSnap => {
            const data = docSnap.data();
            return {
                id: docSnap.id,
                title: data.title,
                description: data.description,
                tags: data.tags,
                url: data.url,
                storagePath: data.storagePath,
                durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
                userId: typeof data.userId === 'string' ? data.userId : undefined,
                username: typeof data.username === 'string' ? data.username : undefined,
                createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
            };
        });
        return fetchedAudio.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
        console.error("Error fetching audio files by username:", error);
        return [];
    }
}

export const getAudioById = cache(async (id: string): Promise<AudioData | null> => {
    if (!id) return null;
    try {
        const docSnap = await getDoc(doc(db, 'audio', id));
        if (!docSnap.exists()) return null;
        const data = docSnap.data();
        return {
            id: docSnap.id,
            title: data.title,
            description: data.description,
            tags: data.tags,
            url: data.url,
            storagePath: data.storagePath,
            durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
            userId: typeof data.userId === 'string' ? data.userId : undefined,
            username: typeof data.username === 'string' ? data.username : undefined,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
    } catch (error) {
        console.error("Error fetching audio by id:", error);
        return null;
    }
});

export interface AnnouncementData {
    contentHtml: string;
    enabled: boolean;
}

export async function getAnnouncement(): Promise<AnnouncementData | null> {
    try {
        const docSnap = await getDoc(doc(db, 'siteConfig', 'announcement'));
        if (!docSnap.exists()) return null;
        const data = docSnap.data();
        return {
            contentHtml: typeof data.contentHtml === 'string' ? data.contentHtml : '',
            enabled: Boolean(data.enabled),
        };
    } catch (error) {
        console.error("Error fetching announcement:", error);
        return null;
    }
}

export async function checkAndIncrementUploadCount(): Promise<{ success: boolean; error?: string }> {
  const UPLOAD_LIMIT = 10;
  const headersList = await headers();
  const rawIp =
    headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headersList.get('x-real-ip')?.trim() ||
    'unknown';

  if (rawIp === 'unknown') {
    // Cannot determine IP (e.g. direct localhost without proxy headers).
    return { success: true };
  }

  const ipKey = rawIp.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uploadCountsRef = collection(db, 'uploadCounts');
  const userDocRef = doc(uploadCountsRef, ipKey);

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
