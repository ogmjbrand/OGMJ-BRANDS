import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'admin-1', email: 'admin@example.com' };
let isAdmin = true;
let articleRows: any[] = [
  { id: 'kb-1', slug: 'getting-started', title: 'Getting started', category: 'onboarding', is_published: false, is_featured: false, views: 0, published_at: null, updated_at: '2026-01-01T00:00:00Z' },
];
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
        if (table !== 'knowledge_base') throw new Error(`unexpected table ${table}`);
        return {
          select() {
            return this;
          },
          order() {
            return Promise.resolve({ data: articleRows, error: null });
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
                    const existing = articleRows.find((a) => a.id === id);
                    if (!existing) return { data: null, error: null };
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
  return new NextRequest('http://localhost/api/admin/knowledge-base');
}

function makePatchRequest(body: any) {
  return new NextRequest('http://localhost/api/admin/knowledge-base/kb-1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const idParams = { params: Promise.resolve({ id: 'kb-1' }) };

describe('Knowledge base admin routes', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    updatedValues = null;
  });

  it('rejects an unauthenticated list request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/admin/knowledge-base/route');
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("REGRESSION: a non-admin can't list articles (would otherwise leak unpublished drafts)", async () => {
    isAdmin = false;
    const { GET } = await import('@/app/api/admin/knowledge-base/route');
    const res = await GET();
    expect(res.status).toBe(403);
  });

  it('lists articles as an admin', async () => {
    const { GET } = await import('@/app/api/admin/knowledge-base/route');
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
  });

  it("REGRESSION: a non-admin can't publish/unpublish an article", async () => {
    isAdmin = false;
    const { PATCH } = await import('@/app/api/admin/knowledge-base/[id]/route');
    const res = await PATCH(makePatchRequest({ is_published: true }), idParams);
    expect(res.status).toBe(403);
    expect(updatedValues).toBeNull();
  });

  it('publishes an article as an admin, setting published_at', async () => {
    const { PATCH } = await import('@/app/api/admin/knowledge-base/[id]/route');
    const res = await PATCH(makePatchRequest({ is_published: true }), idParams);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(updatedValues?.id).toBe('kb-1');
    expect(updatedValues?.values.is_published).toBe(true);
    expect(updatedValues?.values.published_at).not.toBeNull();
    expect(body.data.is_published).toBe(true);
  });

  it('unpublishing clears published_at', async () => {
    const { PATCH } = await import('@/app/api/admin/knowledge-base/[id]/route');
    const res = await PATCH(makePatchRequest({ is_published: false }), idParams);
    expect(res.status).toBe(200);
    expect(updatedValues?.values.is_published).toBe(false);
    expect(updatedValues?.values.published_at).toBeNull();
  });

  it('rejects a non-boolean is_published', async () => {
    const { PATCH } = await import('@/app/api/admin/knowledge-base/[id]/route');
    const res = await PATCH(makePatchRequest({ is_published: 'yes' }), idParams);
    expect(res.status).toBe(400);
  });
});
