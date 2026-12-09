import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';

async function verifyOrderAccess(supabase: any, orderId: string, userId: string) {
  const { data: order } = await supabase
    .from('marketplace_orders')
    .select('id, buyer_id')
    .eq('id', orderId)
    .single();
  if (!order) return null;
  // RLS also enforces this (buyer_id = auth.uid() or platform admin), so this
  // is a clean 403/404 for the caller rather than relying on an empty select.
  if ((order as any).buyer_id !== userId) return null;
  return order;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: orderId } = await params;
    const supabase = await createServerClient();

    const order = await verifyOrderAccess(supabase, orderId, user.id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('order_messages')
      .select('id, order_id, sender_id, message, attachments, is_system, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error('Error listing order messages:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: orderId } = await params;
    const body = await request.json();
    const { message } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message text required' }, { status: 400 });
    }

    const supabase = await createServerClient();

    const order = await verifyOrderAccess(supabase, orderId, user.id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const { data, error } = await (supabase as any)
      .from('order_messages')
      .insert([
        {
          order_id: orderId,
          sender_id: user.id,
          message: message.trim(),
        },
      ])
      .select('id, order_id, sender_id, message, attachments, is_system, created_at')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    console.error('Error sending order message:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
