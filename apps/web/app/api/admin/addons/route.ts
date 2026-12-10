import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createServerClient();

    const { data: status } = await supabase.rpc('get_platform_admin_status');
    if (!(status as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('plan_addons')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error('Error listing admin addons:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createServerClient();

    const { data: status } = await supabase.rpc('get_platform_admin_status');
    if (!(status as any)?.isCurrentUserAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { name, key, description, price, currency, interval, featureKey, featureValue, sortOrder } = body;

    if (!name || !key || !featureKey) {
      return NextResponse.json({ error: 'name, key and featureKey are required' }, { status: 400 });
    }

    const { data, error } = await (supabase as any)
      .from('plan_addons')
      .insert({
        name,
        key,
        description: description ?? null,
        price: price ?? 0,
        currency: currency ?? 'USD',
        interval: interval ?? 'monthly',
        feature_key: featureKey,
        feature_value: featureValue ?? {},
        sort_order: sortOrder ?? 0,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data, message: 'Add-on created' }, { status: 201 });
  } catch (error) {
    console.error('Error creating admin addon:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
