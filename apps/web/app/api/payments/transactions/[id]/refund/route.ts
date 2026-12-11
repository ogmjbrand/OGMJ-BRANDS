import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { reason } = body;

    const supabase = await createServerClient();

    const { data: existing } = await supabase
      .from('payment_transactions')
      .select('business_id, status')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (existing as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!membership || !['owner', 'admin'].includes((membership as any).role)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    if ((existing as any).status !== 'completed') {
      return NextResponse.json({ error: 'Only completed transactions can be refunded' }, { status: 400 });
    }

    const { data, error } = await (supabase as any)
      .from('payment_transactions')
      .update({
        status: 'refunded',
        refunded_at: new Date().toISOString(),
        refund_reason: reason ?? null,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error refunding payment transaction:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
