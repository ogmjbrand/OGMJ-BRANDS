/**
 * OGMJ BRANDS — Custom Domains Service
 *
 * `custom_domains` lets a business attach its own domain or subdomain to a
 * website (or a funnel) built with the website builder, with DNS/SSL
 * verification status tracked per record. This is part of the canonical
 * builder lineage (websites/web_pages/components/web_page_versions/
 * custom_domains), not the legacy sites/pages/sections schema.
 *
 * Scope note: this service manages the domain *records* (add, verify,
 * remove) and surfaces DNS instructions for the business to configure at
 * their registrar. Verification is a real DNS TXT lookup (Node's `dns`
 * module) against a token stored in the row's `metadata` column -- there
 * is no `verification_token` column on this table. It does not provision
 * TLS certificates -- that would require an external SSL provider
 * integration, which is a separate infrastructure decision left for a
 * follow-up; `sslStatus` here just mirrors `status` once DNS verifies.
 */

import type { APIResponse } from "../types";

export type CustomDomainStatus = 'pending' | 'verifying' | 'active' | 'failed';
export type CustomDomainSslStatus = 'pending' | 'issuing' | 'active' | 'failed';

export interface CustomDomain {
  id: string;
  businessId: string;
  websiteId?: string | null;
  funnelId?: string | null;
  domain: string;
  subdomain?: string | null;
  status: CustomDomainStatus;
  sslStatus: CustomDomainSslStatus;
  dnsVerified: boolean;
  verifiedAt?: string | null;
  verificationToken: string;
  createdAt: string;
  updatedAt: string;
}

export interface AddCustomDomainInput {
  businessId: string;
  domain: string;
  websiteId?: string;
  funnelId?: string;
  subdomain?: string;
}

async function parseResponse<T>(response: Response): Promise<APIResponse<T>> {
  const result = await response.json();
  if (!response.ok) {
    return {
      success: false,
      error: { message: result.error || 'Request failed', code: response.status.toString() },
      timestamp: new Date().toISOString(),
    };
  }
  return { success: true, data: result.data, timestamp: new Date().toISOString() };
}

export async function listCustomDomains(businessId: string): Promise<APIResponse<CustomDomain[]>> {
  try {
    const response = await fetch(`/api/builder/domains?businessId=${businessId}`, { method: 'GET' });
    return parseResponse<CustomDomain[]>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function addCustomDomain(input: AddCustomDomainInput): Promise<APIResponse<CustomDomain>> {
  try {
    const response = await fetch('/api/builder/domains', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse<CustomDomain>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function verifyCustomDomain(domainId: string): Promise<APIResponse<CustomDomain>> {
  try {
    const response = await fetch(`/api/builder/domains/${domainId}/verify`, { method: 'POST' });
    return parseResponse<CustomDomain>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function removeCustomDomain(domainId: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/builder/domains/${domainId}`, { method: 'DELETE' });
    return parseResponse<null>(response);
  } catch (error) {
    return {
      success: false,
      error: { message: error instanceof Error ? error.message : 'An error occurred', code: 'NETWORK_ERROR' },
      timestamp: new Date().toISOString(),
    };
  }
}
