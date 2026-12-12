import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let membership: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let addonRow: Record<string, unknown> | null = {
  id: 'addon-1',
  name: 'Extra Seats',
  key: 'extra_seats',
  price: 0,
  currency: 'USD',
  interval: 'monthly',
  feature_key: 'extra_seats',
  feature_value: {},
  is_active: true,
};
let existingBusinessAddon: Record<string, unknown> | null = null;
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
        if (table === 'plan_addons') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return addonRow ? { data: addonRow, error: null } : { data: null, error: { code: 'PGRST116' } };
            },
          };
        }
        if (table === 'business_addons') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return { data: existingBusinessAddon, error: null };
            },
            insert(values: any) {
              insertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  return { data: { id: 'ba-1', ...values, plan_addons: addonRow }, error: null };
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/billing/addons/addon-1/activate', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/billing/addons/[addonId]/activate', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'owner' }, error: null };
    addonRow = {
      id: 'addon-1',
      name: 'Extra Seats',
      key: 'extra_seats',
      price: 0,
      currency: 'USD',
      interval: 'monthly',
      feature_key: 'extra_seats',
      feature_value: {},
      is_active: true,
    };
    existingBusinessAddon = null;
    insertedRows = [];
  });

  it('activates a free add-on for a business admin', async () => {
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({ business_id: 'biz-1', addon_id: 'addon-1', status: 'active' });
    expect(body.data.id).toBe('ba-1');
  });

  it('rejects a priced add-on with 402 and never inserts', async () => {
    addonRow = { ...(addonRow as any), price: 10 };
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(402);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 409 and does not duplicate-insert when already active', async () => {
    existingBusinessAddon = { id: 'ba-existing' };
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(409);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 403 and never inserts for a non-admin business member', async () => {
    membership = { data: { role: 'editor' }, error: null };
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 404 when the add-on does not exist or is inactive', async () => {
    addonRow = null;
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(404);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/billing/addons/[addonId]/activate/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(401);
    expect(insertedRows).toHaveLength(0);
  });
});
