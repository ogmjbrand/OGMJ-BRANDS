import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let insertedRows: any[] = [];

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table !== 'website_analytics') throw new Error(`unexpected table ${table}`);
        return {
          insert(values: any) {
            insertedRows.push(values);
            return Promise.resolve({ data: null, error: null });
          },
        };
      },
    }),
}));

function makeRequest(body: Record<string, unknown>, userAgent = 'Mozilla/5.0 (Macintosh)') {
  return new NextRequest('https://ogmjbrands.com/api/track', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'user-agent': userAgent },
  });
}

describe('POST /api/track', () => {
  beforeEach(() => {
    insertedRows = [];
  });

  it('inserts a pageview beacon with the caller-supplied businessId (no auth required)', async () => {
    const { POST } = await import('@/app/api/track/route');
    const res = await POST(makeRequest({ businessId: 'biz-1', websiteId: 'site-1', pageUrl: '/about' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({
      business_id: 'biz-1',
      website_id: 'site-1',
      page_url: '/about',
      event_type: 'pageview',
      device_type: 'desktop',
    });
  });

  it('detects a mobile device type from the user agent', async () => {
    const { POST } = await import('@/app/api/track/route');
    await POST(makeRequest({ businessId: 'biz-1', pageUrl: '/' }, 'Mozilla/5.0 (Linux; Android 10; Mobile)'));
    expect(insertedRows[0].device_type).toBe('mobile');
  });

  it('defaults eventType to pageview and clamps a custom event through', async () => {
    const { POST } = await import('@/app/api/track/route');
    await POST(makeRequest({ businessId: 'biz-1', pageUrl: '/pricing', eventType: 'cta_click', eventName: 'signup_button' }));
    expect(insertedRows[0]).toMatchObject({ event_type: 'cta_click', event_name: 'signup_button' });
  });

  it('returns 400 and never inserts when businessId is missing', async () => {
    const { POST } = await import('@/app/api/track/route');
    const res = await POST(makeRequest({ pageUrl: '/about' }));

    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 400 and never inserts when pageUrl is missing', async () => {
    const { POST } = await import('@/app/api/track/route');
    const res = await POST(makeRequest({ businessId: 'biz-1' }));

    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });
});
