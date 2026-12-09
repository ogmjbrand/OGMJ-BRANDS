import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createServerClient();

    const { data: adminStatus } = await supabase.rpc('get_platform_admin_status');
    if (!(adminStatus as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const targetType = searchParams.get('target_type');
    const before = searchParams.get('before');
    const limitParam = Number(searchParams.get('limit'));
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 50;

    let query = supabase
      .from('platform_audit_log')
      .select('id, admin_id, action, target_type, target_id, target_email, details, ip_address, created_at')
      .order('created_at', { ascending: false });

    if (action) query = query.eq('action', action);
    if (targetType) query = query.eq('target_type', targetType);
    if (before) query = query.lt('created_at', before);

    const { data, error } = await query.limit(limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error('Error listing platform audit log:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
