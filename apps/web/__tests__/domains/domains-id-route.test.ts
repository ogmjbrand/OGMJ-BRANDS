import { describe, it, expect, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let domainRow: { data: unknown; error: unknown } = { data: { business_id: 'biz-1' }, error: null };
let deleteCalls: string[] = [];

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
            delete() {
              return {
                eq(_col: string, id: string) {
                  deleteCalls.push(id);
                  return Promise.resolve({ data: null, error: null });
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

describe('DELETE /api/builder/domains/[id]', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    domainRow = { data: { business_id: 'biz-1' }, error: null };
    deleteCalls = [];
  });

  it('removes the domain for an owner/admin', async () => {
    const { DELETE } = await import('@/app/api/builder/domains/[id]/route');
    const res = await DELETE(new Request('https://ogmjbrands.com/api/builder/domains/dom-1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'dom-1' }),
    });
    expect(res.status).toBe(200);
    expect(deleteCalls).toEqual(['dom-1']);
  });

  it('returns 404 when the domain does not exist', async () => {
    domainRow = { data: null, error: { code: 'PGRST116' } };
    const { DELETE } = await import('@/app/api/builder/domains/[id]/route');
    const res = await DELETE(new Request('https://ogmjbrands.com/api/builder/domains/missing', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'missing' }),
    });
    expect(res.status).toBe(404);
    expect(deleteCalls).toHaveLength(0);
  });

  it('returns 403 for a member without owner/admin role', async () => {
    accessCheckResult = { data: { role: 'viewer' }, error: null };
    const { DELETE } = await import('@/app/api/builder/domains/[id]/route');
    const res = await DELETE(new Request('https://ogmjbrands.com/api/builder/domains/dom-1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'dom-1' }),
    });
    expect(res.status).toBe(403);
    expect(deleteCalls).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { DELETE } = await import('@/app/api/builder/domains/[id]/route');
    const res = await DELETE(new Request('https://ogmjbrands.com/api/builder/domains/dom-1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'dom-1' }),
    });
    expect(res.status).toBe(401);
    expect(deleteCalls).toHaveLength(0);
  });
});
