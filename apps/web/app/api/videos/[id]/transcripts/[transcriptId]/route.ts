import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; transcriptId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, transcriptId } = await params;
    const supabase = await createServerClient();

    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('business_id')
      .eq('id', id)
      .single();

    if (videoError || !video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (video as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const { data: transcript, error: transcriptError } = await supabase
      .from('transcripts')
      .select('id, video_id')
      .eq('id', transcriptId)
      .single();

    if (transcriptError || !transcript || (transcript as any).video_id !== id) {
      return NextResponse.json({ error: 'Transcript not found' }, { status: 404 });
    }

    const { error } = await supabase.from('transcripts').delete().eq('id', transcriptId);
    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data: null }, { status: 200 });
  } catch (error) {
    console.error('Error deleting video transcript:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
