import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { suggestClipsFromTranscript, type TranscriptSegment } from '@/lib/video/clip-suggestions';

async function verifyVideoAccess(supabase: any, userId: string, videoId: string) {
  const { data: video, error } = await supabase
    .from('videos')
    .select('business_id, transcript_status, metadata')
    .eq('id', videoId)
    .single();

  if (error || !video) {
    throw new ApiError('Video not found', 404);
  }

  const { data: accessCheck } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', video.business_id)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  if (!accessCheck) {
    throw new ApiError('Access denied', 403);
  }

  return video;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return createErrorResponse('Unauthorized', 401);

    const { id: videoId } = await params;
    const supabase = await createServerClient();
    await verifyVideoAccess(supabase, user.id, videoId);

    const { data: suggestions, error } = await supabase
      .from('clips')
      .select('id, video_id, title, start_time, end_time, file_path, score, created_at')
      .eq('video_id', videoId)
      .order('score', { ascending: false });

    if (error) throw new ApiError('Failed to fetch clip suggestions', 500);

    return createSuccessResponse({ suggestions: suggestions || [] });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Regenerates auto-suggested clips from the video's transcript segments.
 * Clears any previous suggestions for this video first, so re-running
 * doesn't accumulate stale rows. Requires a completed transcript --
 * mirrors /transcribe's "honest state" rule rather than guessing.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return createErrorResponse('Unauthorized', 401);

    const { id: videoId } = await params;
    const supabase = await createServerClient();
    const video = await verifyVideoAccess(supabase, user.id, videoId);

    if (video.transcript_status !== 'completed') {
      return createErrorResponse('This video has no completed transcript to suggest clips from', 400);
    }

    const segments: TranscriptSegment[] = Array.isArray(video.metadata?.transcriptSegments)
      ? video.metadata.transcriptSegments
      : [];

    const candidates = suggestClipsFromTranscript(segments, 5);

    const { error: deleteError } = await supabase.from('clips').delete().eq('video_id', videoId);
    if (deleteError) throw new ApiError('Failed to clear previous suggestions', 500);

    if (candidates.length === 0) {
      return createSuccessResponse({ suggestions: [] }, 'No clip-worthy moments found in this transcript');
    }

    const { data: inserted, error: insertError } = await (supabase as any)
      .from('clips')
      .insert(candidates.map((c) => ({ video_id: videoId, ...c })))
      .select();

    if (insertError) throw new ApiError('Failed to save clip suggestions', 500);

    return createSuccessResponse({ suggestions: inserted || [] }, 'Clip suggestions generated');
  } catch (error) {
    return handleApiError(error);
  }
}
