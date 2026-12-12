import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let membership: { data: unknown; error: unknown } = { data: { role: 'editor' }, error: null };
let existingComponent: Record<string, unknown> | null = {
  id: 'comp-1', business_id: 'biz-1', name: 'Hero', visibility: 'private', usage_count: 3,
};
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
        if (table === 'components') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return existingComponent ? { data: existingComponent, error: null } : { data: null, error: { code: 'PGRST116' } };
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
                      return { data: { ...existingComponent, ...values }, error: null };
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

function makeRequest() {
  return new NextRequest('https://ogmjbrands.com/api/builder/components/comp-1/use', { method: 'POST' });
}

describe('POST /api/builder/components/[id]/use', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'editor' }, error: null };
    existingComponent = { id: 'comp-1', business_id: 'biz-1', name: 'Hero', visibility: 'private', usage_count: 3 };
    updatedRows = [];
  });

  it('increments usage_count', async () => {
    const { POST } = await import('@/app/api/builder/components/[id]/use/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'comp-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updatedRows).toHaveLength(1);
    expect(updatedRows[0]).toMatchObject({ id: 'comp-1', values: { usage_count: 4 } });
    expect(body.data.usageCount).toBe(4);
  });

  it('rejects a non-member even for a public component and never updates (matches components_update RLS, which has no public exemption)', async () => {
    existingComponent = { ...(existingComponent as any), visibility: 'public' };
    membership = { data: null, error: { code: 'PGRST116' } };
    const { POST } = await import('@/app/api/builder/components/[id]/use/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(403);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 404 and never updates when the component does not exist', async () => {
    existingComponent = null;
    const { POST } = await import('@/app/api/builder/components/[id]/use/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'missing' }) });

    expect(res.status).toBe(404);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/components/[id]/use/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(401);
    expect(updatedRows).toHaveLength(0);
  });
});
