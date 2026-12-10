import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let membership: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let existingBusinessAddon: Record<string, unknown> | null = { id: 'ba-1' };
let updatedRows: any[] = [];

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
            update(values: any) {
              return {
                eq(_col: string, id: string) {
                  updatedRows.push({ id, values });
                  return {
                    select() {
                      return this;
                    },
                    async single() {
                      return { data: { id, ...values, plan_addons: null }, error: null };
                    },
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

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/billing/addons/addon-1/cancel', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/billing/addons/[addonId]/cancel', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'owner' }, error: null };
    existingBusinessAddon = { id: 'ba-1' };
    updatedRows = [];
  });

  it('cancels an active add-on for a business admin', async () => {
    const { POST } = await import('@/app/api/billing/addons/[addonId]/cancel/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updatedRows).toHaveLength(1);
    expect(updatedRows[0]).toMatchObject({ id: 'ba-1', values: { status: 'canceled' } });
    expect(body.data.status).toBe('canceled');
  });

  it('returns 404 and never updates when there is no active add-on to cancel', async () => {
    existingBusinessAddon = null;
    const { POST } = await import('@/app/api/billing/addons/[addonId]/cancel/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(404);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 403 and never updates for a non-admin business member', async () => {
    membership = { data: { role: 'editor' }, error: null };
    const { POST } = await import('@/app/api/billing/addons/[addonId]/cancel/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(403);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/billing/addons/[addonId]/cancel/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }), { params: Promise.resolve({ addonId: 'addon-1' }) });

    expect(res.status).toBe(401);
    expect(updatedRows).toHaveLength(0);
  });
});
