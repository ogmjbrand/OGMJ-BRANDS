import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let domainRows: any[] = [];
let insertedRows: any[] = [];
let insertResult: { data: unknown; error: unknown } = { data: null, error: null };

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'business_users') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return accessCheckResult;
            },
          };
        }
        if (table === 'custom_domains') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            order() {
              return Promise.resolve({ data: domainRows, error: null });
            },
            insert(values: any) {
              insertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  return insertResult;
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeGetRequest(businessId: string) {
  return new NextRequest(`https://ogmjbrands.com/api/builder/domains?businessId=${businessId}`);
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/builder/domains', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('GET /api/builder/domains', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    domainRows = [];
    insertedRows = [];
    insertResult = { data: null, error: null };
  });

  it('lists a business\'s domains', async () => {
    domainRows = [
      {
        id: 'dom-1',
        business_id: 'biz-1',
        website_id: 'site-1',
        funnel_id: null,
        domain: 'www.example.com',
        subdomain: null,
        status: 'pending',
        ssl_status: 'pending',
        dns_verified: false,
        verified_at: null,
        metadata: { verification_token: 'abc' },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];
    const { GET } = await import('@/app/api/builder/domains/route');
    const res = await GET(makeGetRequest('biz-1'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ domain: 'www.example.com', verificationToken: 'abc', dnsVerified: false });
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/builder/domains/route');
    const res = await GET(makeGetRequest('biz-1'));
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/builder/domains/route');
    const res = await GET(makeGetRequest('biz-1'));
    expect(res.status).toBe(401);
  });
});

describe('POST /api/builder/domains', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    domainRows = [];
    insertedRows = [];
    insertResult = {
      data: {
        id: 'dom-1',
        business_id: 'biz-1',
        website_id: null,
        funnel_id: null,
        domain: 'www.example.com',
        subdomain: null,
        status: 'pending',
        ssl_status: 'pending',
        dns_verified: false,
        verified_at: null,
        metadata: { verification_token: 'generated-token' },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      error: null,
    };
  });

  it('adds a domain and generates a verification token', async () => {
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', domain: 'www.example.com' }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0].domain).toBe('www.example.com');
    expect(insertedRows[0].status).toBe('pending');
    expect(typeof insertedRows[0].metadata.verification_token).toBe('string');
    expect(insertedRows[0].metadata.verification_token.length).toBeGreaterThan(10);
    expect(body.data.verificationToken).toBe('generated-token');
  });

  it('returns 400 for an invalid domain format', async () => {
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', domain: 'not a domain!!' }));
    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 409 on a unique-constraint collision (domain already connected)', async () => {
    insertResult = { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "custom_domains_domain_key"' } };
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', domain: 'www.example.com' }));
    expect(res.status).toBe(409);
  });

  it('returns 403 for a member without owner/admin role', async () => {
    accessCheckResult = { data: { role: 'viewer' }, error: null };
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', domain: 'www.example.com' }));
    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 400 when domain is missing', async () => {
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/domains/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', domain: 'www.example.com' }));
    expect(res.status).toBe(401);
    expect(insertedRows).toHaveLength(0);
  });
});
