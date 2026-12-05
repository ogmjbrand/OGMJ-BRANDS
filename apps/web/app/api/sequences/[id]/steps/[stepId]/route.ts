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

const UPDATABLE_FIELDS = [
  'subject', 'html_body', 'text_body', 'delay_days', 'delay_hours',
  'send_time', 'name', 'preview_text', 'position', 'variables',
];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; stepId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: sequenceId, stepId } = await params;
    const body = await request.json();
    const supabase = await createServerClient();

    const { sequence, hasAccess } = await verifySequenceAccess(supabase, sequenceId, user.id);
    if (!sequence) {
      return createErrorResponse('Sequence not found', 404);
    }
    if (!hasAccess) {
      return createErrorResponse('Access denied', 403);
    }

    const updateData: Record<string, unknown> = {};
    for (const key of UPDATABLE_FIELDS) {
      if (body[key] !== undefined) updateData[key] = body[key];
    }
    updateData.updated_at = new Date().toISOString();

    const { data: step, error } = await (supabase as any)
      .from('email_sequence_steps')
      .update(updateData)
      .eq('id', stepId)
      .eq('sequence_id', sequenceId)
      .select()
      .single();

    if (error) {
      return createErrorResponse('Failed to update step', 500);
    }
    if (!step) {
      return createErrorResponse('Step not found', 404);
    }

    return createSuccessResponse(step);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; stepId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: sequenceId, stepId } = await params;
    const supabase = await createServerClient();

    const { sequence, hasAccess } = await verifySequenceAccess(supabase, sequenceId, user.id);
    if (!sequence) {
      return createErrorResponse('Sequence not found', 404);
    }
    if (!hasAccess) {
      return createErrorResponse('Access denied', 403);
    }

    const { error } = await supabase
      .from('email_sequence_steps')
      .delete()
      .eq('id', stepId)
      .eq('sequence_id', sequenceId);

    if (error) {
      return createErrorResponse('Failed to delete step', 500);
    }

    return createSuccessResponse({ message: 'Step deleted successfully' });
  } catch (error) {
    return handleApiError(error);
  }
}
