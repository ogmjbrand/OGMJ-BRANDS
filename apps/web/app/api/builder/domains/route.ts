import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { randomBytes } from 'crypto';

/** Postgres unique-violation code -- what `custom_domains_domain_key` raises on a collision. */
const POSTGRES_UNIQUE_VIOLATION = '23505';

/** RFC-ish hostname shape: labels of letters/digits/hyphens separated by dots, at least one dot. */
const DOMAIN_PATTERN = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

function mapDomain(row: any) {
  return {
    id: row.id,
    businessId: row.business_id,
    websiteId: row.website_id,
    funnelId: row.funnel_id,
    domain: row.domain,
    subdomain: row.subdomain,
    status: row.status,
    sslStatus: row.ssl_status,
    dnsVerified: row.dns_verified,
    verifiedAt: row.verified_at,
    verificationToken: row.metadata?.verification_token ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    if (!businessId) {
      return createErrorResponse('Business ID required', 400);
    }

    const supabase = await createServerClient();

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', businessId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const { data, error } = await supabase
      .from('custom_domains')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return createSuccessResponse((data || []).map(mapDomain));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const body = await request.json();
    const { businessId, domain, websiteId, funnelId, subdomain } = body;

    if (!businessId || !domain) {
      return createErrorResponse('Business ID and domain are required', 400);
    }

    const normalizedDomain = String(domain).trim().toLowerCase();
    if (!DOMAIN_PATTERN.test(normalizedDomain)) {
      return createErrorResponse('Invalid domain format', 400);
    }

    const supabase = await createServerClient();

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', businessId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck || !['owner', 'admin'].includes(accessCheck.role)) {
      return createErrorResponse('Access denied', 403);
    }

    const verificationToken = randomBytes(16).toString('hex');

    const { data, error } = await supabase
      .from('custom_domains')
      .insert({
        business_id: businessId,
        website_id: websiteId || null,
        funnel_id: funnelId || null,
        domain: normalizedDomain,
        subdomain: subdomain || null,
        status: 'pending',
        ssl_status: 'pending',
        dns_verified: false,
        metadata: { verification_token: verificationToken },
      } as any)
      .select()
      .single();

    if (error) {
      if (error.code === POSTGRES_UNIQUE_VIOLATION) {
        return createErrorResponse('This domain is already connected to a site', 409);
      }
      throw error;
    }

    return createSuccessResponse(mapDomain(data), undefined, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
