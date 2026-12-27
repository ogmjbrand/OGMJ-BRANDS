import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let currentPage: Record<string, unknown> | null = {
  business_id: 'biz-1',
  website_id: 'site-1',
  status: 'draft',
  title: 'About',
  slug: 'about',
  content: { sections: [{ type: 'heading', text: 'About us' }] },
  seo: { title: 'About' },
  settings: {},
  version: 2,
};
let updatedPageResult: { data: unknown; error: unknown } = { data: { id: 'page-1', version: 3 }, error: null };
let versionInsertResult: { data: unknown; error: unknown } = { data: null, error: null };
let versionListResult: { data: unknown; error: unknown } = {
  data: [
    { id: 'ver-2', page_id: 'page-1', version: 2, title: 'About', slug: 'about', published_by: 'user-1', published_at: '2026-02-01T00:00:00Z' },
    { id: 'ver-1', page_id: 'page-1', version: 1, title: 'About (old)', slug: 'about', published_by: 'user-1', published_at: '2026-01-01T00:00:00Z' },
  ],
  error: null,
};
let versionSnapshot: Record<string, unknown> | null = {
  page_id: 'page-1',
  title: 'About (old)',
  slug: 'about',
  content: { sections: [{ type: 'heading', text: 'Old content' }] },
  seo: { title: 'About (old)' },
  settings: {},
};
let insertedVersionRows: any[] = [];
let updatedPageValues: any = null;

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
              return currentPage ? { data: currentPage, error: null } : { data: null, error: { code: 'PGRST116' } };
            },
            update(values: any) {
              updatedPageValues = values;
              return {
                eq() {
                  return this;
                },
                select() {
                  return this;
                },
                async single() {
                  return updatedPageResult;
                },
              };
            },
          };
        }
        if (table === 'web_page_versions') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            order() {
              return Promise.resolve(versionListResult);
            },
            async single() {
              return versionSnapshot ? { data: versionSnapshot, error: null } : { data: null, error: null };
            },
            insert(values: any) {
              insertedVersionRows.push(values);
              return Promise.resolve(versionInsertResult);
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(path: string) {
  return new NextRequest(`https://ogmjbrands.com${path}`, { method: 'POST' });
}

describe('POST /api/builder/pages/[id]/publish (version snapshot)', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    currentPage = {
      business_id: 'biz-1',
      website_id: 'site-1',
      status: 'draft',
      title: 'About',
      slug: 'about',
      content: { sections: [{ type: 'heading', text: 'About us' }] },
      seo: { title: 'About' },
      settings: {},
      version: 2,
    };
    updatedPageResult = { data: { id: 'page-1', version: 3 }, error: null };
    versionInsertResult = { data: null, error: null };
    insertedVersionRows = [];
    updatedPageValues = null;
  });

  it('bumps the version and snapshots the published state into web_page_versions', async () => {
    const { POST } = await import('@/app/api/builder/pages/[id]/publish/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/publish'), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(200);
    expect(updatedPageValues).toMatchObject({ status: 'published', version: 3 });
    expect(insertedVersionRows).toHaveLength(1);
    expect(insertedVersionRows[0]).toMatchObject({
      page_id: 'page-1',
      website_id: 'site-1',
      business_id: 'biz-1',
      version: 3,
      title: 'About',
      slug: 'about',
      published_by: 'user-1',
    });
  });

  it('REGRESSION: a failed version snapshot never blocks the publish itself', async () => {
    versionInsertResult = { data: null, error: { message: 'insert failed' } };
    const { POST } = await import('@/app/api/builder/pages/[id]/publish/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/publish'), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(200);
  });

  it('returns 403 when the user lacks access', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/builder/pages/[id]/publish/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/publish'), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(403);
    expect(insertedVersionRows).toHaveLength(0);
  });
});

describe('GET /api/builder/pages/[id]/versions', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
  });

  it('lists versions newest-first', async () => {
    const { GET } = await import('@/app/api/builder/pages/[id]/versions/route');
    const res = await GET(makeRequest('/api/builder/pages/page-1/versions'), { params: Promise.resolve({ id: 'page-1' }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].version).toBe(2);
  });

  it('returns 403 for a non-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/builder/pages/[id]/versions/route');
    const res = await GET(makeRequest('/api/builder/pages/page-1/versions'), { params: Promise.resolve({ id: 'page-1' }) });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/builder/pages/[id]/versions/[versionId]/restore', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    currentPage = { business_id: 'biz-1', version: 2 };
    versionSnapshot = {
      page_id: 'page-1',
      title: 'About (old)',
      slug: 'about',
      content: { sections: [{ type: 'heading', text: 'Old content' }] },
      seo: { title: 'About (old)' },
      settings: {},
    };
    updatedPageValues = null;
  });

  it('restores the snapshot content and bumps the version', async () => {
    const { POST } = await import('@/app/api/builder/pages/[id]/versions/[versionId]/restore/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/versions/ver-1/restore'), {
      params: Promise.resolve({ id: 'page-1', versionId: 'ver-1' }),
    });
    expect(res.status).toBe(200);
    expect(updatedPageValues).toMatchObject({
      title: 'About (old)',
      slug: 'about',
      content: { sections: [{ type: 'heading', text: 'Old content' }] },
      seo: { title: 'About (old)' },
      version: 3,
    });
  });

  it('REGRESSION: refuses to restore a version belonging to a different page', async () => {
    versionSnapshot = { page_id: 'other-page', title: 'x', slug: 'x', content: {}, seo: {}, settings: {} };
    const { POST } = await import('@/app/api/builder/pages/[id]/versions/[versionId]/restore/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/versions/ver-1/restore'), {
      params: Promise.resolve({ id: 'page-1', versionId: 'ver-1' }),
    });
    expect(res.status).toBe(404);
    expect(updatedPageValues).toBeNull();
  });

  it('returns 404 when the version does not exist', async () => {
    versionSnapshot = null;
    const { POST } = await import('@/app/api/builder/pages/[id]/versions/[versionId]/restore/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/versions/missing/restore'), {
      params: Promise.resolve({ id: 'page-1', versionId: 'missing' }),
    });
    expect(res.status).toBe(404);
  });

  it('returns 403 when the user lacks access', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/builder/pages/[id]/versions/[versionId]/restore/route');
    const res = await POST(makeRequest('/api/builder/pages/page-1/versions/ver-1/restore'), {
      params: Promise.resolve({ id: 'page-1', versionId: 'ver-1' }),
    });
    expect(res.status).toBe(403);
    expect(updatedPageValues).toBeNull();
  });
});
