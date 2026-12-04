import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

async function verifySequenceAccess(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  sequenceId: string,
  userId: string
) {
  const { data: sequence, error: fetchError } = await supabase
    .from('email_sequences')
    .select('id, business_id')
    .eq('id', sequenceId)
    .single();

  if (fetchError || !sequence) {
    return { sequence: null, hasAccess: false };
  }

  const { data: accessCheck } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', (sequence as any).business_id)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  return { sequence, hasAccess: Boolean(accessCheck) };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: sequenceId } = await params;
    const supabase = await createServerClient();

    const { sequence, hasAccess } = await verifySequenceAccess(supabase, sequenceId, user.id);
    if (!sequence) {
      return createErrorResponse('Sequence not found', 404);
    }
    if (!hasAccess) {
      return createErrorResponse('Access denied', 403);
    }

    const { data: steps, error } = await supabase
      .from('email_sequence_steps')
      .select('*')
      .eq('sequence_id', sequenceId)
      .order('position', { ascending: true });

    if (error) {
      return createErrorResponse('Failed to fetch steps', 500);
    }

    return createSuccessResponse(steps || []);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: sequenceId } = await params;
    const body = await request.json();
    const { subject, html_body, text_body, delay_days, delay_hours, send_time, name, preview_text } = body;

    if (!subject || !html_body) {
      return createErrorResponse('subject and html_body are required', 400);
    }

    const supabase = await createServerClient();

    const { sequence, hasAccess } = await verifySequenceAccess(supabase, sequenceId, user.id);
    if (!sequence) {
      return createErrorResponse('Sequence not found', 404);
    }
    if (!hasAccess) {
      return createErrorResponse('Access denied', 403);
    }

    const { data: existingSteps } = await supabase
      .from('email_sequence_steps')
      .select('position')
      .eq('sequence_id', sequenceId)
      .order('position', { ascending: false })
      .limit(1);

    const nextPosition = existingSteps && existingSteps.length > 0 ? (existingSteps[0] as any).position + 1 : 1;

    const { data: step, error } = await (supabase as any)
      .from('email_sequence_steps')
      .insert({
        business_id: (sequence as any).business_id,
        sequence_id: sequenceId,
        position: nextPosition,
        subject,
        html_body,
        text_body: text_body ?? null,
        delay_days: delay_days ?? 0,
        delay_hours: delay_hours ?? 0,
        send_time: send_time ?? null,
        name: name ?? null,
        preview_text: preview_text ?? null,
      })
      .select()
      .single();

    if (error) {
      return createErrorResponse('Failed to create step', 500);
    }

    return createSuccessResponse(step, undefined, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
