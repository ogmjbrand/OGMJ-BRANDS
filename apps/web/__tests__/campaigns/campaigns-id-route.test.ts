import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const campaignRow: Record<string, any> = {};
let noAccess = false;
let deleteCalls = 0;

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
          delete() {
            return {
              eq() {
                deleteCalls += 1;
                return Promise.resolve({ error: null });
              },
            };
          },
          update(values: any) {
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
  deleteCalls = 0;
}

describe('DELETE /api/marketing/campaigns/[id]', () => {
  beforeEach(() => reset());

  it('deletes a draft campaign for a member', async () => {
    const { DELETE } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await DELETE(new NextRequest('https://ogmjbrands.com/x', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(200);
    expect(deleteCalls).toBe(1);
  });

  it('returns 404 for a missing campaign', async () => {
    reset({ __notFound: true });
    const { DELETE } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await DELETE(new NextRequest('https://ogmjbrands.com/x', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(404);
    expect(deleteCalls).toBe(0);
  });

  it('returns 403 for a non-member without deleting', async () => {
    noAccess = true;
    const { DELETE } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await DELETE(new NextRequest('https://ogmjbrands.com/x', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(403);
    expect(deleteCalls).toBe(0);
  });

  it('refuses to delete a non-draft campaign', async () => {
    reset({ status: 'sent' });
    const { DELETE } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await DELETE(new NextRequest('https://ogmjbrands.com/x', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'camp-1' }),
    });

    expect(res.status).toBe(400);
    expect(deleteCalls).toBe(0);
  });
});

describe('PATCH /api/marketing/campaigns/[id]', () => {
  beforeEach(() => reset());

  it('updates a draft campaign for a member', async () => {
    const { PATCH } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await PATCH(
      new NextRequest('https://ogmjbrands.com/x', { method: 'PATCH', body: JSON.stringify({ name: 'New name' }) }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(200);
    expect(campaignRow.name).toBe('New name');
  });

  it('returns 403 for a non-member', async () => {
    noAccess = true;
    const { PATCH } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await PATCH(
      new NextRequest('https://ogmjbrands.com/x', { method: 'PATCH', body: JSON.stringify({ name: 'New name' }) }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(403);
  });

  it('refuses to edit a non-draft campaign', async () => {
    reset({ status: 'scheduled' });
    const { PATCH } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await PATCH(
      new NextRequest('https://ogmjbrands.com/x', { method: 'PATCH', body: JSON.stringify({ name: 'New name' }) }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(400);
  });

  it('returns 404 for a missing campaign', async () => {
    reset({ __notFound: true });
    const { PATCH } = await import('@/app/api/marketing/campaigns/[id]/route');
    const res = await PATCH(
      new NextRequest('https://ogmjbrands.com/x', { method: 'PATCH', body: JSON.stringify({ name: 'New name' }) }),
      { params: Promise.resolve({ id: 'camp-1' }) }
    );

    expect(res.status).toBe(404);
  });
});
