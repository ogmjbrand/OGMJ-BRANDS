import { createServerClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

export async function GET() {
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

    // RLS also restricts unpublished rows to admins (knowledge_base_admin_all),
    // so this only ever returns everything for a confirmed admin.
    const { data, error } = await supabase
      .from('knowledge_base')
      .select('id, slug, title, category, is_published, is_featured, views, published_at, updated_at')
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error('Error listing knowledge base articles:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
