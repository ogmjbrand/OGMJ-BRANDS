import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let membership: { data: unknown; error: unknown } = { data: { role: 'editor' }, error: null };
let listRows: any[] = [
  { id: 'comp-1', business_id: 'biz-1', name: 'Hero', type: 'hero', category: null, props: {}, styles: {}, code: null, thumbnail_url: null, preview_url: null, status: 'draft', visibility: 'private', usage_count: 0, created_at: '2026-01-01', updated_at: '2026-01-01' },
];
let insertedRows: any[] = [];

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
              return membership;
            },
          };
        }
        if (table === 'components') {
          return {
            select() {
              return this;
            },
            or() {
              return this;
            },
            order() {
              return Promise.resolve({ data: listRows, error: null });
            },
            insert(values: any) {
              insertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  return { data: { id: 'comp-new', ...values }, error: null };
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeGetRequest(businessId = 'biz-1') {
  return new NextRequest(`https://ogmjbrands.com/api/builder/components?businessId=${businessId}`);
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/builder/components', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('GET /api/builder/components', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'editor' }, error: null };
    listRows = [
      { id: 'comp-1', business_id: 'biz-1', name: 'Hero', type: 'hero', category: null, props: {}, styles: {}, code: null, thumbnail_url: null, preview_url: null, status: 'draft', visibility: 'private', usage_count: 0, created_at: '2026-01-01', updated_at: '2026-01-01' },
    ];
  });

  it('lists the business library', async () => {
    const { GET } = await import('@/app/api/builder/components/route');
    const res = await GET(makeGetRequest());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].name).toBe('Hero');
  });

  it('returns 403 for a non-member', async () => {
    membership = { data: null, error: { code: 'PGRST116' } };
    const { GET } = await import('@/app/api/builder/components/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/builder/components/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });
});

describe('POST /api/builder/components', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'editor' }, error: null };
    insertedRows = [];
  });

  it('creates a component with private visibility by default', async () => {
    const { POST } = await import('@/app/api/builder/components/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Pricing', type: 'pricing-table' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({ business_id: 'biz-1', name: 'Pricing', type: 'pricing-table', visibility: 'private' });
    expect(body.data.id).toBe('comp-new');
  });

  it('rejects a viewer role with 403 and never inserts (matches the components_insert RLS policy)', async () => {
    membership = { data: { role: 'viewer' }, error: null };
    const { POST } = await import('@/app/api/builder/components/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Pricing', type: 'pricing-table' }));

    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('rejects an owner role with 403 and never inserts (the RLS policy excludes owner, by design)', async () => {
    membership = { data: { role: 'owner' }, error: null };
    const { POST } = await import('@/app/api/builder/components/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Pricing', type: 'pricing-table' }));

    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 400 and never inserts when required fields are missing', async () => {
    const { POST } = await import('@/app/api/builder/components/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1' }));

    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/components/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', name: 'Pricing', type: 'pricing-table' }));

    expect(res.status).toBe(401);
    expect(insertedRows).toHaveLength(0);
  });
});
