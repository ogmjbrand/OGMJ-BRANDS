/**
 * OGMJ BRANDS — Video Transcripts (Translations) Service
 *
 * `transcripts` holds per-language transcript text for a video, separate
 * from `videos.transcription`/`transcript_status`, which already hold the
 * single, original-language transcript produced by the transcribe
 * pipeline (AssemblyAI/Deepgram). This table is for additional-language
 * translations of that primary transcript -- e.g. a Spanish translation
 * of an English video's transcript, for multi-language captions/exports.
 */

import type { APIResponse } from "../types";

export interface VideoTranscript {
  id: string;
  videoId: string;
  language: string;
  content: string;
  createdAt: string;
}

async function parseResponse<T>(response: Response): Promise<APIResponse<T>> {
  const result = await response.json();
  if (!response.ok) {
    return {
      success: false,
      error: { message: result.error || 'Request failed', code: response.status.toString() },
      timestamp: new Date().toISOString(),
    };
  }
  return { success: true, data: result.data, timestamp: new Date().toISOString() };
}

export async function listVideoTranscripts(videoId: string): Promise<APIResponse<VideoTranscript[]>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/transcripts`, { method: 'GET' });
    return parseResponse<VideoTranscript[]>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}

/** Translates the video's primary transcript into `language` via the configured AI provider and saves it. */
export async function translateVideoTranscript(videoId: string, language: string): Promise<APIResponse<VideoTranscript>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/transcripts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language }),
    });
    return parseResponse<VideoTranscript>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteVideoTranscript(videoId: string, transcriptId: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/transcripts/${transcriptId}`, { method: 'DELETE' });
    return parseResponse<null>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}
