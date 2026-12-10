/**
 * OGMJ BRANDS — Auto Clip Suggestions Service
 *
 * Client wrapper for /api/videos/[id]/clip-suggestions, which reads/writes
 * the `clips` table (heuristically-scored candidate highlight clips
 * derived from a video's transcript). See lib/video/clip-suggestions.ts
 * for the scoring itself.
 */

import type { APIResponse } from '../types';

export interface ClipSuggestionRow {
  id: string;
  video_id: string;
  title: string | null;
  start_time: number | null;
  end_time: number | null;
  file_path: string | null;
  score: number | null;
  created_at: string;
}

export async function listClipSuggestions(videoId: string): Promise<APIResponse<ClipSuggestionRow[]>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/clip-suggestions`);
    const body = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: 'LIST_CLIP_SUGGESTIONS_ERROR', message: body?.error || 'Failed to load clip suggestions' },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: body.data?.suggestions || [], timestamp: new Date().toISOString() };
  } catch (error) {
    return {
      success: false,
      error: { code: 'CLIP_SUGGESTIONS_ERROR', message: error instanceof Error ? error.message : 'Failed to load clip suggestions' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function generateClipSuggestions(videoId: string): Promise<APIResponse<ClipSuggestionRow[]>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/clip-suggestions`, { method: 'POST' });
    const body = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: 'GENERATE_CLIP_SUGGESTIONS_ERROR', message: body?.error || 'Failed to generate clip suggestions' },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: body.data?.suggestions || [], timestamp: new Date().toISOString() };
  } catch (error) {
    return {
      success: false,
      error: { code: 'CLIP_SUGGESTIONS_ERROR', message: error instanceof Error ? error.message : 'Failed to generate clip suggestions' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function promoteClipSuggestion(videoId: string, clipId: string): Promise<APIResponse<unknown>> {
  try {
    const response = await fetch(`/api/videos/${videoId}/clip-suggestions/${clipId}/promote`, { method: 'POST' });
    const body = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: 'PROMOTE_CLIP_SUGGESTION_ERROR', message: body?.error || 'Failed to promote clip suggestion' },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: body.data, timestamp: new Date().toISOString() };
  } catch (error) {
    return {
      success: false,
      error: { code: 'CLIP_SUGGESTIONS_ERROR', message: error instanceof Error ? error.message : 'Failed to promote clip suggestion' },
      timestamp: new Date().toISOString(),
    };
  }
}
