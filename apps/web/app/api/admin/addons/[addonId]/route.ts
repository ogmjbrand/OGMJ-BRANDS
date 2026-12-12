import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

const ALLOWED_FIELDS: Record<string, string> = {
  isActive: 'is_active',
  name: 'name',
  description: 'description',
  price: 'price',
  currency: 'currency',
  interval: 'interval',
  sortOrder: 'sort_order',
};

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ addonId: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { addonId } = await params;
    const body = await request.json();

    const supabase = await createServerClient();

    const { data: status } = await supabase.rpc('get_platform_admin_status');
    if (!(status as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const update: Record<string, unknown> = {};
    for (const [key, column] of Object.entries(ALLOWED_FIELDS)) {
      if (key in body) {
        update[column] = body[key];
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const { data, error } = await (supabase as any)
      .from('plan_addons')
      .update(update)
      .eq('id', addonId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data, message: 'Add-on updated' }, { status: 200 });
  } catch (error) {
    console.error('Error updating admin addon:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
