import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let sourcePage: Record<string, unknown> | null = {
  business_id: 'biz-1',
  website_id: 'site-1',
  title: 'About',
  slug: 'about',
  type: 'page',
  content: { sections: [{ type: 'heading', text: 'About us' }] },
  seo: { title: 'About' },
  settings: {},
};
/** Queue of { data, error } the mocked INSERT's final .single() returns, one per call, in order. */
let insertResults: Array<{ data: unknown; error: unknown }> = [];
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
              return accessCheckResult;
            },
          };
        }
        if (table === 'web_pages') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return sourcePage ? { data: sourcePage, error: null } : { data: null, error: { code: 'PGRST116' } };
            },
            insert(values: any) {
              insertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  const next = insertResults.shift();
                  return next ?? { data: null, error: { code: 'TEST_NO_RESULT_CONFIGURED' } };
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
  return new NextRequest('https://ogmjbrands.com/api/builder/pages/page-1/duplicate', { method: 'POST' });
}

describe('POST /api/builder/pages/[id]/duplicate', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    sourcePage = {
      business_id: 'biz-1',
      website_id: 'site-1',
      title: 'About',
      slug: 'about',
      type: 'page',
      content: { sections: [{ type: 'heading', text: 'About us' }] },
      seo: { title: 'About' },
      settings: {},
    };
    insertResults = [];
    insertedRows = [];
  });

  it('copies content/seo/settings, appends "(Copy)" to the title, tries "<slug>-copy", and always starts as draft', async () => {
    insertResults = [{ data: { id: 'page-2', title: 'About (Copy)', slug: 'about-copy' }, error: null }];
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({
      business_id: 'biz-1',
      website_id: 'site-1',
      title: 'About (Copy)',
      slug: 'about-copy',
      content: { sections: [{ type: 'heading', text: 'About us' }] },
      seo: { title: 'About' },
      status: 'draft',
    });
    expect(body.data.id).toBe('page-2');
  });

  it('retries with "-copy-2", "-copy-3", ... on a slug collision (23505)', async () => {
    insertResults = [
      { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "web_pages_website_id_slug_key"' } },
      { data: { id: 'page-3', slug: 'about-copy-2' }, error: null },
    ];
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });

    expect(res.status).toBe(201);
    expect(insertedRows).toHaveLength(2);
    expect(insertedRows[0].slug).toBe('about-copy');
    expect(insertedRows[1].slug).toBe('about-copy-2');
  });

  it('returns a safe 409 (not a raw database error) when every retry attempt still collides', async () => {
    insertResults = Array.from({ length: 10 }, () => ({
      data: null,
      error: { code: '23505', message: 'duplicate key value violates unique constraint "web_pages_website_id_slug_key"' },
    }));
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.success).toBe(false);
    expect(insertedRows).toHaveLength(10);
  });

  it('returns a safe 500 (not the raw database error) for a non-collision insert failure', async () => {
    insertResults = [{ data: null, error: { code: '23503', message: 'insert or update on table "web_pages" violates foreign key constraint' } }];
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.success).toBe(false);
    expect(insertedRows).toHaveLength(1); // did not retry a non-collision error
  });

  it('returns 404 when the source page does not exist', async () => {
    sourcePage = null;
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 403 when the user lacks access to the source page\'s business', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/pages/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(401);
    expect(insertedRows).toHaveLength(0);
  });
});
