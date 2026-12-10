import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

/**
 * Promotes an auto-suggested clip (from `clips`) into a real, exportable
 * `video_clips` row -- reusing the manual clip-export pipeline that
 * already exists at /api/videos/[id]/clips rather than duplicating it.
 * The suggestion row is removed on success so it doesn't linger
 * alongside its promoted counterpart.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; clipId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return createErrorResponse('Unauthorized', 401);

    const { id: videoId, clipId } = await params;
    const supabase = await createServerClient();

    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('business_id')
      .eq('id', videoId)
      .single();

    if (videoError || !video) throw new ApiError('Video not found', 404);

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (video as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) throw new ApiError('Access denied', 403);

    const { data: suggestion, error: suggestionError } = await supabase
      .from('clips')
      .select('id, video_id, title, start_time, end_time')
      .eq('id', clipId)
      .eq('video_id', videoId)
      .single();

    if (suggestionError || !suggestion) throw new ApiError('Suggestion not found', 404);

    const { data: clip, error: insertError } = await (supabase as any)
      .from('video_clips')
      .insert({
        business_id: (video as any).business_id,
        video_id: videoId,
        title: (suggestion as any).title,
        start_time_seconds: (suggestion as any).start_time,
        end_time_seconds: (suggestion as any).end_time,
        aspect_ratio: '16:9',
        status: 'pending',
        created_by: user.id,
      })
      .select()
      .single();

    if (insertError) throw new ApiError('Failed to promote clip suggestion', 500);

    await supabase.from('clips').delete().eq('id', clipId);

    return createSuccessResponse(clip, 'Clip suggestion promoted');
  } catch (error) {
    return handleApiError(error);
  }
}
