import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const campaignRow: Record<string, any> = {};
let noAccess = false;
let updateCalls = 0;

function makeSupabaseMock() {
  return {
    from(table: string) {
      if (table === 'business_users') {
        return {
          select() { return this; },
          eq() { return this; },
          async single() {
            return { data: noAccess ? null : { role: 'owner' }, error: null };
          },
        };
      }
      if (table === 'campaigns') {
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return { data: campaignRow.__notFound ? null : { ...campaignRow }, error: null };
                  },
                };
              },
            };
          },
          update(values: any) {
            updateCalls += 1;
            return {
              eq() {
                return {
                  select() {
                    return {
                      async single() {
                        Object.assign(campaignRow, values);
                        return { data: { ...campaignRow }, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
}

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve({ id: 'user-1', email: 'user@example.com' }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () => Promise.resolve(makeSupabaseMock()),
}));

function reset(overrides: Record<string, any> = {}) {
  for (const key of Object.keys(campaignRow)) delete campaignRow[key];
  Object.assign(campaignRow, { id: 'camp-1', business_id: 'biz-1', status: 'draft', name: 'Launch' }, overrides);
  noAccess = false;
  updateCalls = 0;
}

describe('POST /api/marketing/campaigns/[id]/schedule', () => {
  beforeEach(() => reset());

  it('schedules a draft campaign', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/schedule/route');
    const res = await POST(
      new NextRequest('https://ogmjbrands.com/x', {
        method: 'POST',
        body: JSON.stringify({ scheduledAt: '2027-01-01T00:00:00.000Z' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.status).toBe('scheduled');
    expect(body.data.scheduled_at).toBe('2027-01-01T00:00:00.000Z');
  });

  it('returns 400 when scheduledAt is missing', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/schedule/route');
    const res = await POST(new NextRequest('https://ogmjbrands.com/x', { method: 'POST', body: JSON.stringify({}) }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(400);
    expect(updateCalls).toBe(0);
  });

  it('refuses to schedule a non-draft campaign', async () => {
    reset({ status: 'sent' });
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/schedule/route');
    const res = await POST(
      new NextRequest('https://ogmjbrands.com/x', {
        method: 'POST',
        body: JSON.stringify({ scheduledAt: '2027-01-01T00:00:00.000Z' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(400);
    expect(updateCalls).toBe(0);
  });

  it('returns 403 for a non-member', async () => {
    noAccess = true;
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/schedule/route');
    const res = await POST(
      new NextRequest('https://ogmjbrands.com/x', {
        method: 'POST',
        body: JSON.stringify({ scheduledAt: '2027-01-01T00:00:00.000Z' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(403);
    expect(updateCalls).toBe(0);
  });

  it('returns 404 for a missing campaign', async () => {
    reset({ __notFound: true });
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/schedule/route');
    const res = await POST(
      new NextRequest('https://ogmjbrands.com/x', {
        method: 'POST',
        body: JSON.stringify({ scheduledAt: '2027-01-01T00:00:00.000Z' }),
      }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(404);
  });
});

describe('POST /api/marketing/campaigns/[id]/cancel', () => {
  beforeEach(() => reset({ status: 'scheduled', scheduled_at: '2027-01-01T00:00:00.000Z' }));

  it('cancels a scheduled campaign', async () => {
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/cancel/route');
    const res = await POST(new NextRequest('https://ogmjbrands.com/x', { method: 'POST' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.status).toBe('cancelled');
    expect(body.data.scheduled_at).toBeNull();
  });

  it('refuses to cancel a draft campaign', async () => {
    reset({ status: 'draft' });
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/cancel/route');
    const res = await POST(new NextRequest('https://ogmjbrands.com/x', { method: 'POST' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(400);
    expect(updateCalls).toBe(0);
  });

  it('returns 403 for a non-member', async () => {
    noAccess = true;
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/cancel/route');
    const res = await POST(new NextRequest('https://ogmjbrands.com/x', { method: 'POST' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(403);
    expect(updateCalls).toBe(0);
  });

  it('returns 404 for a missing campaign', async () => {
    reset({ __notFound: true });
    const { POST } = await import('@/app/api/marketing/campaigns/[id]/cancel/route');
    const res = await POST(new NextRequest('https://ogmjbrands.com/x', { method: 'POST' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(404);
  });
});
