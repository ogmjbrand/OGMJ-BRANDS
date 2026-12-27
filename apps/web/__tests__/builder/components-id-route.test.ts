import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let membership: { data: unknown; error: unknown } = { data: { role: 'editor' }, error: null };
let existingComponent: Record<string, unknown> | null = {
  id: 'comp-1', business_id: 'biz-1', name: 'Hero', type: 'hero', category: null, props: {}, styles: {}, code: null, thumbnail_url: null, preview_url: null, status: 'draft', visibility: 'private', usage_count: 0, created_at: '2026-01-01', updated_at: '2026-01-01',
};
let updatedRows: any[] = [];
let deletedIds: string[] = [];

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
            eq(_col: string, id: string) {
              this._id = id;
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
            delete() {
              return {
                eq: (_col: string, id: string) => {
                  deletedIds.push(id);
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

function makePatchRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/builder/components/comp-1', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

function makeDeleteRequest() {
  return new NextRequest('https://ogmjbrands.com/api/builder/components/comp-1', { method: 'DELETE' });
}

describe('PATCH /api/builder/components/[id]', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'editor' }, error: null };
    existingComponent = {
      id: 'comp-1', business_id: 'biz-1', name: 'Hero', type: 'hero', category: null, props: {}, styles: {}, code: null, thumbnail_url: null, preview_url: null, status: 'draft', visibility: 'private', usage_count: 0, created_at: '2026-01-01', updated_at: '2026-01-01',
    };
    updatedRows = [];
  });

  it('updates allowed fields for an editor', async () => {
    const { PATCH } = await import('@/app/api/builder/components/[id]/route');
    const res = await PATCH(makePatchRequest({ name: 'New Hero', status: 'published' }), { params: Promise.resolve({ id: 'comp-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(updatedRows).toHaveLength(1);
    expect(updatedRows[0]).toMatchObject({ id: 'comp-1', values: { name: 'New Hero', status: 'published' } });
    expect(body.data.name).toBe('New Hero');
  });

  it('returns 403 and never updates for a viewer', async () => {
    membership = { data: { role: 'viewer' }, error: null };
    const { PATCH } = await import('@/app/api/builder/components/[id]/route');
    const res = await PATCH(makePatchRequest({ name: 'New Hero' }), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(403);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 404 and never updates when the component does not exist', async () => {
    existingComponent = null;
    const { PATCH } = await import('@/app/api/builder/components/[id]/route');
    const res = await PATCH(makePatchRequest({ name: 'New Hero' }), { params: Promise.resolve({ id: 'missing' }) });

    expect(res.status).toBe(404);
    expect(updatedRows).toHaveLength(0);
  });

  it('returns 400 and never updates when no valid fields are given', async () => {
    const { PATCH } = await import('@/app/api/builder/components/[id]/route');
    const res = await PATCH(makePatchRequest({ unknownField: 'x' }), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(400);
    expect(updatedRows).toHaveLength(0);
  });
});

describe('DELETE /api/builder/components/[id]', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    membership = { data: { role: 'admin' }, error: null };
    existingComponent = {
      id: 'comp-1', business_id: 'biz-1', name: 'Hero', type: 'hero', category: null, props: {}, styles: {}, code: null, thumbnail_url: null, preview_url: null, status: 'draft', visibility: 'private', usage_count: 0, created_at: '2026-01-01', updated_at: '2026-01-01',
    };
    deletedIds = [];
  });

  it('deletes for an admin', async () => {
    const { DELETE } = await import('@/app/api/builder/components/[id]/route');
    const res = await DELETE(makeDeleteRequest(), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(200);
    expect(deletedIds).toEqual(['comp-1']);
  });

  it('returns 403 and never deletes for an editor (delete is admin-only, matching components_delete RLS)', async () => {
    membership = { data: { role: 'editor' }, error: null };
    const { DELETE } = await import('@/app/api/builder/components/[id]/route');
    const res = await DELETE(makeDeleteRequest(), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(403);
    expect(deletedIds).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { DELETE } = await import('@/app/api/builder/components/[id]/route');
    const res = await DELETE(makeDeleteRequest(), { params: Promise.resolve({ id: 'comp-1' }) });

    expect(res.status).toBe(401);
    expect(deletedIds).toHaveLength(0);
  });
});
