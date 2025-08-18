'use server';

/**
 * @fileOverview AI flow for generating tags for audio uploads.
 *
 * - generateAudioTags - A function that suggests tags for audio uploads.
 * - GenerateAudioTagsInput - The input type for the generateAudioTags function.
 * - GenerateAudioTagsOutput - The return type for the generateAudioTags function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateAudioTagsInputSchema = z.object({
  audioDataUri: z
    .string()
    .describe(
      "The audio recording as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  description: z.string().describe('The user provided description of the audio.'),
});
export type GenerateAudioTagsInput = z.infer<typeof GenerateAudioTagsInputSchema>;

const GenerateAudioTagsOutputSchema = z.object({
  tags: z.array(z.string()).describe('Suggested tags for the audio recording.'),
});
export type GenerateAudioTagsOutput = z.infer<typeof GenerateAudioTagsOutputSchema>;

export async function generateAudioTags(input: GenerateAudioTagsInput): Promise<GenerateAudioTagsOutput> {
  return generateAudioTagsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateAudioTagsPrompt',
  input: {schema: GenerateAudioTagsInputSchema},
  output: {schema: GenerateAudioTagsOutputSchema},
  prompt: `You are an expert in audio content tagging. Given an audio recording and its description, you will suggest relevant tags.

Description: {{{description}}}
Audio: {{media url=audioDataUri}}

Suggest at least 5 relevant tags.`,
});

const generateAudioTagsFlow = ai.defineFlow(
  {
    name: 'generateAudioTagsFlow',
    inputSchema: GenerateAudioTagsInputSchema,
    outputSchema: GenerateAudioTagsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
