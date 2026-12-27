import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let campaignRows: any[] = [];
let insertedRow: any = null;

function reset() {
  currentUser = { id: 'user-1', email: 'user@example.com' };
  accessCheckResult = { data: { role: 'owner' }, error: null };
  campaignRows = [];
  insertedRow = null;
}

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'business_users') {
          return {
            select() { return this; },
            eq() { return this; },
            async single() { return accessCheckResult; },
          };
        }
        if (table === 'campaigns') {
          return {
            select() { return this; },
            eq() { return this; },
            order() { return Promise.resolve({ data: campaignRows, error: null }); },
            insert(values: any) {
              insertedRow = { id: 'camp-new', created_at: new Date().toISOString(), ...values };
              return this;
            },
            single() { return Promise.resolve({ data: insertedRow, error: null }); },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeListRequest(params: Record<string, string>) {
  const search = new URLSearchParams(params).toString();
  return new NextRequest(`https://ogmjbrands.com/api/marketing/campaigns?${search}`);
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/marketing/campaigns', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('GET /api/marketing/campaigns', () => {
  beforeEach(reset);

  it('lists campaigns for a business member', async () => {
    campaignRows = [{ id: 'c1', name: 'Launch' }];
    const { GET } = await import('@/app/api/marketing/campaigns/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toEqual(campaignRows);
  });

  it('returns 403 for a non-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/marketing/campaigns/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/marketing/campaigns/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when businessId is missing', async () => {
    const { GET } = await import('@/app/api/marketing/campaigns/route');
    const res = await GET(makeListRequest({}));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/marketing/campaigns', () => {
  beforeEach(reset);

  it('creates a draft campaign defaulting to type "email"', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Launch' }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.name).toBe('Launch');
    expect(body.data.type).toBe('email');
    expect(body.data.business_id).toBe('biz-1');
    expect(body.data.owner_id).toBe('user-1');
  });

  it('honors an explicit type', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Launch', type: 'sms' }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.type).toBe('sms');
  });

  it('returns 400 when name is missing', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(400);
    expect(insertedRow).toBeNull();
  });

  it('returns 403 for a non-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/marketing/campaigns/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Launch' }));
    expect(res.status).toBe(403);
    expect(insertedRow).toBeNull();
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/marketing/campaigns/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Launch' }));
    expect(res.status).toBe(401);
  });
});
