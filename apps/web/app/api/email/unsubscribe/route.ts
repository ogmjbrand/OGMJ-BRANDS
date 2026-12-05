import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

function decodeToken(token: string): { businessId: string; email: string } | null {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf-8');
    const sepIndex = decoded.indexOf(':');
    if (sepIndex === -1) return null;
    const businessId = decoded.slice(0, sepIndex);
    const email = decoded.slice(sepIndex + 1);
    if (!businessId || !email) return null;
    return { businessId, email };
  } catch {
    return null;
  }
}

export function encodeUnsubscribeToken(businessId: string, email: string): string {
  return Buffer.from(`${businessId}:${email}`, 'utf-8').toString('base64url');
}

async function recordUnsubscribe(businessId: string, email: string, reason?: string) {
  const supabase = await createServerClient();
  return (supabase as any)
    .from('email_unsubscribes')
    .upsert(
      { business_id: businessId, email, reason: reason ?? null },
      { onConflict: 'business_id,email', ignoreDuplicates: false }
    );
}

// GET only decodes and redirects to the confirmation page — it never mutates data,
// so an email client or scanner that prefetches the link can't unsubscribe someone
// without them confirming.
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('t');
  if (!token) {
    return NextResponse.json({ error: 'Missing token' }, { status: 400 });
  }

  const decoded = decodeToken(token);
  if (!decoded) {
    return NextResponse.json({ error: 'Invalid unsubscribe link' }, { status: 400 });
  }

  return NextResponse.redirect(
    new URL(`/unsubscribe?t=${encodeURIComponent(token)}&email=${encodeURIComponent(decoded.email)}`, request.url)
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, businessId, email, reason } = body;

    let targetBusinessId = businessId;
    let targetEmail = email;

    if (token) {
      const decoded = decodeToken(token);
      if (!decoded) {
        return NextResponse.json({ error: 'Invalid unsubscribe link' }, { status: 400 });
      }
      targetBusinessId = decoded.businessId;
      targetEmail = decoded.email;
    }

    if (!targetBusinessId || typeof targetBusinessId !== 'string') {
      return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
    }
    if (!targetEmail || typeof targetEmail !== 'string' || !targetEmail.includes('@')) {
      return NextResponse.json({ error: 'A valid email is required' }, { status: 400 });
    }

    const { error } = await recordUnsubscribe(targetBusinessId, targetEmail.trim().toLowerCase(), reason);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: { email: targetEmail } }, { status: 200 });
  } catch (error) {
    console.error('Error recording unsubscribe:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
