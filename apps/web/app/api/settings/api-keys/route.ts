import { createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { randomBytes, createHash } from 'crypto';
import { API_KEY_SCOPES } from '@/lib/services/api-keys.service';

function transformApiKey(row: any) {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.key_prefix,
    scopes: row.scopes || [],
    lastUsedAt: row.last_used_at,
    expiresAt: row.expires_at,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

async function verifyBusinessAccess(supabase: any, businessId: string, userId: string) {
  const { data: userAccess } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();
  return userAccess;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    if (!businessId) {
      return NextResponse.json({ error: 'Business ID required' }, { status: 400 });
    }

    const supabase = await createServerClient();

    const userAccess = await verifyBusinessAccess(supabase, businessId, user.id);
    if (!userAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('api_keys')
      .select('id, name, key_prefix, scopes, last_used_at, expires_at, is_active, created_at')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, data: (data || []).map(transformApiKey) },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error listing API keys:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    if (!businessId) {
      return NextResponse.json({ error: 'Business ID required' }, { status: 400 });
    }

    const body = await request.json();
    const { name, scopes, expiresAt } = body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Key name required' }, { status: 400 });
    }

    const requestedScopes: string[] = Array.isArray(scopes) ? scopes : [];
    const invalidScope = requestedScopes.find((s) => !API_KEY_SCOPES.includes(s as any));
    if (invalidScope) {
      return NextResponse.json({ error: `Invalid scope: ${invalidScope}` }, { status: 400 });
    }

    const supabase = await createServerClient();

    const userAccess = await verifyBusinessAccess(supabase, businessId, user.id);
    if (!userAccess || !['owner', 'admin'].includes((userAccess as any).role)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    // The plaintext key is only ever returned in this response -- only its
    // hash is persisted, so it can't be recovered later, only revoked.
    const secret = randomBytes(24).toString('base64url');
    const plaintextKey = `ogmj_live_${secret}`;
    const keyHash = createHash('sha256').update(plaintextKey).digest('hex');
    const keyPrefix = plaintextKey.slice(0, 14);

    const { data, error } = await (supabase as any)
      .from('api_keys')
      .insert([
        {
          business_id: businessId,
          user_id: user.id,
          name: name.trim(),
          key_prefix: keyPrefix,
          key_hash: keyHash,
          scopes: requestedScopes,
          expires_at: expiresAt || null,
        },
      ])
      .select('id, name, key_prefix, scopes, last_used_at, expires_at, is_active, created_at')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, data: { ...transformApiKey(data), plaintextKey } },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating API key:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    const keyId = searchParams.get('keyId');
    if (!businessId || !keyId) {
      return NextResponse.json({ error: 'Business ID and key ID required' }, { status: 400 });
    }

    const supabase = await createServerClient();

    const userAccess = await verifyBusinessAccess(supabase, businessId, user.id);
    if (!userAccess || !['owner', 'admin'].includes((userAccess as any).role)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { error } = await (supabase as any)
      .from('api_keys')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', keyId)
      .eq('business_id', businessId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error revoking API key:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
