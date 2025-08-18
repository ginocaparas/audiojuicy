'use server';

import { generateAudioTags } from '@/ai/flows/generate-audio-tags';
import type { GenerateAudioTagsInput } from '@/ai/flows/generate-audio-tags';

export async function getAITags(input: GenerateAudioTagsInput) {
  try {
    const result = await generateAudioTags(input);
    return { success: true, tags: result.tags };
  } catch (error) {
    console.error(error);
    return { success: false, error: 'Failed to generate tags.' };
  }
}
