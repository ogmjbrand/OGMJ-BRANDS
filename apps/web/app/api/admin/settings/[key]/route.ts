import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { logPlatformAdminAction } from '@/lib/audit-log';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { key } = await params;
    const body = await request.json();
    const { value, description } = body;

    if (value === undefined) {
      return NextResponse.json({ error: 'A setting value is required' }, { status: 400 });
    }

    const supabase = await createServerClient();

    const { data: adminStatus } = await supabase.rpc('get_platform_admin_status');
    if (!(adminStatus as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { data, error } = await (supabase as any)
      .from('platform_settings')
      .update({ value, description: description ?? null, updated_by: user.id })
      .eq('key', key)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Setting not found' }, { status: 404 });
    }

    await logPlatformAdminAction(supabase, {
      adminId: user.id,
      action: 'platform_setting.update',
      targetType: 'platform_setting',
      details: { key },
      request,
    });

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error updating platform setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { key } = await params;
    const supabase = await createServerClient();

    const { data: adminStatus } = await supabase.rpc('get_platform_admin_status');
    if (!(adminStatus as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { error } = await supabase.from('platform_settings').delete().eq('key', key);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logPlatformAdminAction(supabase, {
      adminId: user.id,
      action: 'platform_setting.delete',
      targetType: 'platform_setting',
      details: { key },
      request,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting platform setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
