import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { logPlatformAdminAction } from '@/lib/audit-log';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createServerClient();

    // platform_settings_read allows SELECT for everyone, so this route is
    // reachable by any signed-in user; writes are gated below by admin status,
    // enforced again by RLS (platform_settings_write_admin).
    const { data, error } = await supabase
      .from('platform_settings')
      .select('id, key, value, description, updated_at')
      .order('key', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error('Error listing platform settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { key, value, description } = body;

    if (!key || typeof key !== 'string' || !key.trim()) {
      return NextResponse.json({ error: 'A setting key is required' }, { status: 400 });
    }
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
      .insert({ key: key.trim(), value, description: description || null, updated_by: user.id })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logPlatformAdminAction(supabase, {
      adminId: user.id,
      action: 'platform_setting.create',
      targetType: 'platform_setting',
      details: { key: key.trim() },
      request,
    });

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    console.error('Error creating platform setting:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
