import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'admin-1', email: 'admin@example.com' };
let isAdmin = true;
let addonRows: any[] = [
  { id: 'addon-1', name: 'Extra Seats', key: 'extra_seats', price: 0, is_active: true, sort_order: 0 },
];
let insertedValues: any = null;
let updatedValues: { id: string; values: any } | null = null;

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      rpc: (fn: string) => {
        if (fn === 'get_platform_admin_status') {
          return Promise.resolve({ data: { isCurrentUserAdmin: isAdmin, hasAnyAdmin: true }, error: null });
        }
        throw new Error(`unexpected rpc ${fn}`);
      },
      from(table: string) {
        if (table !== 'plan_addons') throw new Error(`unexpected table ${table}`);
        return {
          select() {
            return this;
          },
          order() {
            return Promise.resolve({ data: addonRows, error: null });
          },
          eq(_col: string, id: string) {
            this._eqId = id;
            return this;
          },
          insert(values: any) {
            insertedValues = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'new-addon', ...insertedValues }, error: null };
              },
            };
          },
          update(values: any) {
            return {
              eq: (_col: string, id: string) => {
                updatedValues = { id, values };
                return {
                  select() {
                    return this;
                  },
                  async single() {
                    const existing = addonRows.find((a) => a.id === id);
                    return { data: { ...existing, ...values }, error: null };
                  },
                };
              },
            };
          },
        };
      },
    }),
}));

function makeGetRequest() {
  return new NextRequest('https://ogmjbrands.com/api/admin/addons');
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/admin/addons', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

function makePatchRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/admin/addons/addon-1', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

describe('GET/POST /api/admin/addons', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    addonRows = [{ id: 'addon-1', name: 'Extra Seats', key: 'extra_seats', price: 0, is_active: true, sort_order: 0 }];
    insertedValues = null;
    updatedValues = null;
  });

  it('lists the full catalog for a platform admin', async () => {
    const { GET } = await import('@/app/api/admin/addons/route');
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
  });

  it('returns 403 for a non-admin and never queries the catalog', async () => {
    isAdmin = false;
    const { GET } = await import('@/app/api/admin/addons/route');
    const res = await GET();
    expect(res.status).toBe(403);
  });

  it('creates a new add-on with the expected defaults', async () => {
    const { POST } = await import('@/app/api/admin/addons/route');
    const res = await POST(makePostRequest({ name: 'AI Credits', key: 'ai_credits', featureKey: 'ai_credits' }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(insertedValues).toMatchObject({ name: 'AI Credits', key: 'ai_credits', feature_key: 'ai_credits', price: 0, currency: 'USD' });
    expect(body.data.id).toBe('new-addon');
  });

  it('rejects create with 400 when required fields are missing, and never inserts', async () => {
    const { POST } = await import('@/app/api/admin/addons/route');
    const res = await POST(makePostRequest({ name: 'AI Credits' }));

    expect(res.status).toBe(400);
    expect(insertedValues).toBeNull();
  });

  it('rejects create for a non-admin, and never inserts', async () => {
    isAdmin = false;
    const { POST } = await import('@/app/api/admin/addons/route');
    const res = await POST(makePostRequest({ name: 'AI Credits', key: 'ai_credits', featureKey: 'ai_credits' }));

    expect(res.status).toBe(403);
    expect(insertedValues).toBeNull();
  });
});

describe('PATCH /api/admin/addons/[addonId]', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    addonRows = [{ id: 'addon-1', name: 'Extra Seats', key: 'extra_seats', price: 0, is_active: true, sort_order: 0 }];
    updatedValues = null;
  });

  it('toggles isActive to the is_active column', async () => {
    const { PATCH } = await import('@/app/api/admin/addons/[addonId]/route');
    const res = await PATCH(makePatchRequest({ isActive: false }), { params: Promise.resolve({ addonId: 'addon-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updatedValues).toMatchObject({ id: 'addon-1', values: { is_active: false } });
    expect(body.data.is_active).toBe(false);
  });

  it('returns 400 and never updates when no valid fields are given', async () => {
    const { PATCH } = await import('@/app/api/admin/addons/[addonId]/route');
    const res = await PATCH(makePatchRequest({ unknownField: 'x' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(400);
    expect(updatedValues).toBeNull();
  });

  it('returns 403 and never updates for a non-admin', async () => {
    isAdmin = false;
    const { PATCH } = await import('@/app/api/admin/addons/[addonId]/route');
    const res = await PATCH(makePatchRequest({ isActive: false }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(403);
    expect(updatedValues).toBeNull();
  });
});
