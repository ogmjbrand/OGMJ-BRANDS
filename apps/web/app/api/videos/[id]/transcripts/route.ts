import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { AI_MODEL, getAnthropicClient, isAIConfigured } from '@/lib/ai/anthropic';
import { enforceAIUsageLimit } from '@/lib/ai/usage-limits';

function mapTranscript(row: any) {
  return {
    id: row.id,
    videoId: row.video_id,
    language: row.language,
    content: row.content,
    createdAt: row.created_at,
  };
}

async function verifyVideoAccess(supabase: any, userId: string, videoId: string) {
  const { data: video, error } = await supabase
    .from('videos')
    .select('business_id, transcription')
    .eq('id', videoId)
    .single();

  if (error || !video) {
    return { video: null, membership: null };
  }

  const { data: membership } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', video.business_id)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  return { video, membership };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabase = await createServerClient();
    const { video, membership } = await verifyVideoAccess(supabase, user.id, id);

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }
    if (!membership) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('transcripts')
      .select('*')
      .eq('video_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, data: (data || []).map(mapTranscript) }, { status: 200 });
  } catch (error) {
    console.error('Error listing video transcripts:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Translates the video's primary transcript (`videos.transcription`) into the requested language and saves it as a new `transcripts` row. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const language = typeof body?.language === 'string' ? body.language.trim() : '';
    if (!language) {
      return NextResponse.json({ error: 'Target language is required' }, { status: 400 });
    }

    const { id } = await params;
    const supabase = await createServerClient();
    const { video, membership } = await verifyVideoAccess(supabase, user.id, id);

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }
    if (!membership) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    if (!video.transcription) {
      return NextResponse.json({ error: 'This video has no transcript to translate yet' }, { status: 400 });
    }

    if (!isAIConfigured()) {
      return NextResponse.json(
        { error: 'AI is not configured', hint: 'ANTHROPIC_API_KEY is not set on this deployment.' },
        { status: 503 }
      );
    }

    const usageLimited = await enforceAIUsageLimit(video.business_id, 'ai:generate', 'video-transcript-translate');
    if (usageLimited) return usageLimited;

    const client = getAnthropicClient();
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 4_000,
      system: `You are a professional translator. Translate the given video transcript into ${language}. Return ONLY the translated text -- no preamble, no notes, no markdown.`,
      messages: [{ role: 'user', content: video.transcription }],
    });

    const translated = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();

    if (!translated) {
      return NextResponse.json({ error: 'Translation returned no content' }, { status: 502 });
    }

    const { data: inserted, error: insertError } = await supabase
      .from('transcripts')
      .insert({ video_id: id, language, content: translated } as any)
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    return NextResponse.json({ success: true, data: mapTranscript(inserted) }, { status: 201 });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.APIError) {
      return NextResponse.json({ error: 'AI request failed' }, { status: 502 });
    }
    console.error('Error translating video transcript:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
