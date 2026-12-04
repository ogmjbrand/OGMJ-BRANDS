import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let sourceWebsite: Record<string, unknown> | null = {
  business_id: 'biz-1',
  name: 'My Site',
  description: 'A site',
  template_id: null,
  seo_title: null,
  seo_description: null,
  favicon_url: null,
  metadata: {},
  settings: {},
};
let sourcePages: Array<Record<string, unknown>> = [
  { title: 'Home', slug: 'home', type: 'page', content: { sections: [] }, seo: {}, settings: {} },
  { title: 'About', slug: 'about', type: 'page', content: { sections: [] }, seo: {}, settings: {} },
];
/** Queue of { data, error } the mocked `websites` INSERT's final .single() returns, one per call. */
let websiteInsertResults: Array<{ data: unknown; error: unknown }> = [];
let websiteInsertedRows: any[] = [];
let pageInsertedRows: any[] = [];
/** Queue of { error } for each `web_pages` INSERT call (data is unused by the route), one per call. */
let pageInsertErrors: Array<{ error: unknown }> = [];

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
        if (table === 'websites') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return sourceWebsite ? { data: sourceWebsite, error: null } : { data: null, error: { code: 'PGRST116' } };
            },
            insert(values: any) {
              websiteInsertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  const next = websiteInsertResults.shift();
                  return next ?? { data: null, error: { code: 'TEST_NO_RESULT_CONFIGURED' } };
                },
              };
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
            then(resolve: any) {
              // Awaited directly (no .single()) by the route's page-fetch query.
              resolve({ data: sourcePages, error: null });
            },
            insert(values: any) {
              pageInsertedRows.push(values);
              const next = pageInsertErrors.shift();
              return Promise.resolve(next ?? { error: null });
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest() {
  return new NextRequest('https://ogmjbrands.com/api/builder/sites/site-1/duplicate', { method: 'POST' });
}

describe('POST /api/builder/sites/[id]/duplicate', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    sourceWebsite = {
      business_id: 'biz-1',
      name: 'My Site',
      description: 'A site',
      template_id: null,
      seo_title: null,
      seo_description: null,
      favicon_url: null,
      metadata: {},
      settings: {},
    };
    sourcePages = [
      { title: 'Home', slug: 'home', type: 'page', content: { sections: [] }, seo: {}, settings: {} },
      { title: 'About', slug: 'about', type: 'page', content: { sections: [] }, seo: {}, settings: {} },
    ];
    websiteInsertResults = [];
    websiteInsertedRows = [];
    pageInsertedRows = [];
    pageInsertErrors = [];
  });

  it('copies the website as "<name> (Copy)" (draft) and every one of its pages, keeping each page\'s original slug', async () => {
    websiteInsertResults = [{ data: { id: 'site-2', name: 'My Site (Copy)', slug: 'my-site-copy' }, error: null }];
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'site-1' }) });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(websiteInsertedRows[0]).toMatchObject({ name: 'My Site (Copy)', slug: 'my-site-copy', status: 'draft' });
    expect(pageInsertedRows).toHaveLength(2);
    expect(pageInsertedRows[0]).toMatchObject({ website_id: 'site-2', title: 'Home', slug: 'home', status: 'draft' });
    expect(pageInsertedRows[1]).toMatchObject({ website_id: 'site-2', title: 'About', slug: 'about', status: 'draft' });
    expect(body.data.pagesCopied).toBe(2);
  });

  it('retries the website slug on a 23505 collision', async () => {
    websiteInsertResults = [
      { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "websites_slug_unique"' } },
      { data: { id: 'site-2', slug: 'my-site-copy-2' }, error: null },
    ];
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'site-1' }) });

    expect(res.status).toBe(201);
    expect(websiteInsertedRows).toHaveLength(2);
    expect(websiteInsertedRows[0].slug).toBe('my-site-copy');
    expect(websiteInsertedRows[1].slug).toBe('my-site-copy-2');
  });

  it('reports pagesCopied accounting for any individual page insert failure', async () => {
    websiteInsertResults = [{ data: { id: 'site-2' }, error: null }];
    pageInsertErrors = [{ error: null }, { error: { code: '23505', message: 'collision' } }];
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'site-1' }) });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.pagesCopied).toBe(1);
  });

  it('returns 404 when the source website does not exist', async () => {
    sourceWebsite = null;
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
    expect(websiteInsertedRows).toHaveLength(0);
  });

  it('returns 403 when the user lacks access to the source website\'s business', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'site-1' }) });
    expect(res.status).toBe(403);
    expect(websiteInsertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/builder/sites/[id]/duplicate/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'site-1' }) });
    expect(res.status).toBe(401);
    expect(websiteInsertedRows).toHaveLength(0);
  });
});
