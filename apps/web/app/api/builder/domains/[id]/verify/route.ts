import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { resolveTxt } from 'node:dns/promises';

export const dynamic = 'force-dynamic';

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

/**
 * Checks for a TXT record at `_ogmj-verify.<domain>` matching the stored
 * verification token. A lookup failure (NXDOMAIN, no records, network
 * error) is treated as "not yet verified" rather than thrown -- the
 * business just hasn't set up DNS yet, which is an expected, retryable
 * state, not a server error.
 */
async function isDnsVerified(domain: string, token: string): Promise<boolean> {
  try {
    const records = await resolveTxt(`_ogmj-verify.${domain}`);
    return records.some((chunks) => chunks.join('').trim() === token);
  } catch {
    return false;
  }
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id } = await params;
    const supabase = await createServerClient();

    const { data: domainRow, error: fetchError } = await supabase
      .from('custom_domains')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !domainRow) {
      return createErrorResponse('Domain not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', domainRow.business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const token = domainRow.metadata?.verification_token;
    const verified = token ? await isDnsVerified(domainRow.domain, token) : false;

    const updates = verified
      ? {
          status: 'active',
          ssl_status: 'active',
          dns_verified: true,
          verified_at: new Date().toISOString(),
        }
      : { status: 'verifying' };

    const { data: updated, error: updateError } = await supabase
      .from('custom_domains')
      .update(updates as any)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    return createSuccessResponse(mapDomain(updated));
  } catch (error) {
    return handleApiError(error);
  }
}
