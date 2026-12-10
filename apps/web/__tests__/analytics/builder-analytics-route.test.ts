import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let analyticsRows: any[] = [];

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
        if (table === 'website_analytics') {
          const chain: any = {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            gte() {
              return this;
            },
            then(resolve: any) {
              return resolve({ data: analyticsRows, error: null });
            },
          };
          return chain;
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(params: Record<string, string>) {
  const search = new URLSearchParams(params).toString();
  return new NextRequest(`https://ogmjbrands.com/api/builder/analytics?${search}`);
}

describe('GET /api/builder/analytics', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    analyticsRows = [];
  });

  it('aggregates pageviews, unique visitors, bounce rate, top pages, and event counts', async () => {
    analyticsRows = [
      { page_url: '/', visitor_id: 'v1', is_bounce: false, event_type: 'pageview' },
      { page_url: '/', visitor_id: 'v2', is_bounce: true, event_type: 'pageview' },
      { page_url: '/pricing', visitor_id: 'v1', is_bounce: false, event_type: 'pageview' },
      { page_url: '/pricing', visitor_id: null, is_bounce: false, event_type: 'cta_click' },
    ];
    const { GET } = await import('@/app/api/builder/analytics/route');
    const res = await GET(makeRequest({ businessId: 'biz-1' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.totalPageviews).toBe(3);
    expect(body.data.uniqueVisitors).toBe(2);
    expect(body.data.bounceRate).toBe(33);
    expect(body.data.topPages).toEqual([
      { pageUrl: '/', views: 2 },
      { pageUrl: '/pricing', views: 1 },
    ]);
    expect(body.data.eventCounts).toEqual(
      expect.arrayContaining([
        { eventType: 'pageview', count: 3 },
        { eventType: 'cta_click', count: 1 },
      ])
    );
  });

  it('returns zeroed results when there is no data for the period', async () => {
    analyticsRows = [];
    const { GET } = await import('@/app/api/builder/analytics/route');
    const res = await GET(makeRequest({ businessId: 'biz-1', period: '7d' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toMatchObject({ totalPageviews: 0, uniqueVisitors: 0, bounceRate: 0, topPages: [], eventCounts: [] });
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/builder/analytics/route');
    const res = await GET(makeRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/builder/analytics/route');
    const res = await GET(makeRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when businessId is missing', async () => {
    const { GET } = await import('@/app/api/builder/analytics/route');
    const res = await GET(makeRequest({}));
    expect(res.status).toBe(400);
  });
});
