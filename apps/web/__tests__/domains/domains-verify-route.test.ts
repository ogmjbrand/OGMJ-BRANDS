import { describe, it, expect, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let domainRow: { data: unknown; error: unknown } = {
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
    metadata: { verification_token: 'the-token' },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  error: null,
};
let updateCalls: any[] = [];
let resolveTxtImpl: (hostname: string) => Promise<string[][]>;

vi.mock('node:dns/promises', () => ({
  resolveTxt: (hostname: string) => resolveTxtImpl(hostname),
}));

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
            async single() {
              return domainRow;
            },
            update(values: any) {
              updateCalls.push(values);
              return {
                eq() {
                  return this;
                },
                select() {
                  return this;
                },
                async single() {
                  return {
                    data: { ...(domainRow.data as any), ...values },
                    error: null,
                  };
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest() {
  return new Request('https://ogmjbrands.com/api/builder/domains/dom-1/verify', { method: 'POST' });
}

describe('POST /api/builder/domains/[id]/verify', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    domainRow = {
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
        metadata: { verification_token: 'the-token' },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      error: null,
    };
    updateCalls = [];
    resolveTxtImpl = async () => {
      throw Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' });
    };
  });

  it('marks the domain active when the TXT record matches the token', async () => {
    resolveTxtImpl = async (hostname) => {
      expect(hostname).toBe('_ogmj-verify.www.example.com');
      return [['the-token']];
    };
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'dom-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updateCalls[0]).toMatchObject({ status: 'active', ssl_status: 'active', dns_verified: true });
    expect(body.data.status).toBe('active');
  });

  it('leaves the domain pending/verifying when the TXT record is missing', async () => {
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'dom-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updateCalls[0]).toMatchObject({ status: 'verifying' });
    expect(body.data.dnsVerified).toBe(false);
  });

  it('leaves the domain unverified when the TXT record value does not match', async () => {
    resolveTxtImpl = async () => [['some-other-value']];
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'dom-1' }) });
    expect(updateCalls[0]).toMatchObject({ status: 'verifying' });
  });

  it('returns 404 when the domain does not exist', async () => {
    domainRow = { data: null, error: { code: 'PGRST116' } };
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
    expect(updateCalls).toHaveLength(0);
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'dom-1' }) });
    expect(res.status).toBe(403);
    expect(updateCalls).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/domains/[id]/verify/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'dom-1' }) });
    expect(res.status).toBe(401);
    expect(updateCalls).toHaveLength(0);
  });
});
