import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

async function verifyAccess(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  businessId: string,
  userId: string
) {
  const { data: membership } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();
  return membership;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, type, subject, content, audienceFilter } = body;

    const supabase = await createServerClient();

    const { data: existing } = await supabase.from('campaigns').select('business_id, status').eq('id', id).single();
    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const membership = await verifyAccess(supabase, (existing as any).business_id, user.id);
    if (!membership) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    if ((existing as any).status !== 'draft') {
      return NextResponse.json({ error: 'Only draft campaigns can be edited' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (type !== undefined) updates.type = type;
    if (subject !== undefined) updates.subject = subject;
    if (content !== undefined) updates.content = content;
    if (audienceFilter !== undefined) updates.audience_filter = audienceFilter;

    const { data, error } = await (supabase as any).from('campaigns').update(updates).eq('id', id).select().single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error updating campaign:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabase = await createServerClient();

    const { data: existing } = await supabase.from('campaigns').select('business_id, status').eq('id', id).single();
    if (!existing) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const membership = await verifyAccess(supabase, (existing as any).business_id, user.id);
    if (!membership) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    if ((existing as any).status !== 'draft') {
      return NextResponse.json({ error: 'Only draft campaigns can be deleted' }, { status: 400 });
    }

    const { error } = await supabase.from('campaigns').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
