import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const transactionRow: Record<string, any> = {};
let noAccess = false;
let notAdmin = false;
let updateCalls = 0;

function makeSupabaseMock() {
  return {
    from(table: string) {
      if (table === 'business_users') {
        return {
          select() { return this; },
          eq() { return this; },
          async single() {
            if (noAccess) return { data: null, error: null };
            return { data: { role: notAdmin ? 'member' : 'owner' }, error: null };
          },
        };
      }
      if (table === 'payment_transactions') {
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return { data: transactionRow.__notFound ? null : { ...transactionRow }, error: null };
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
                        Object.assign(transactionRow, values);
                        return { data: { ...transactionRow }, error: null };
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
  for (const key of Object.keys(transactionRow)) delete transactionRow[key];
  Object.assign(transactionRow, { id: 'txn-1', business_id: 'biz-1', status: 'completed' }, overrides);
  noAccess = false;
  notAdmin = false;
  updateCalls = 0;
}

function makeRequest(reason?: string) {
  return new NextRequest('https://ogmjbrands.com/x', { method: 'POST', body: JSON.stringify({ reason }) });
}

describe('POST /api/payments/transactions/[id]/refund', () => {
  beforeEach(() => reset());

  it('refunds a completed transaction', async () => {
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest('Customer request'), { params: Promise.resolve({ id: 'txn-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.status).toBe('refunded');
    expect(body.data.refund_reason).toBe('Customer request');
    expect(updateCalls).toBe(1);
  });

  it('returns 404 for a missing transaction', async () => {
    reset({ __notFound: true });
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'txn-1' }) });

    expect(res.status).toBe(404);
    expect(updateCalls).toBe(0);
  });

  it('returns 403 for a non-member', async () => {
    noAccess = true;
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'txn-1' }) });

    expect(res.status).toBe(403);
    expect(updateCalls).toBe(0);
  });

  it('returns 403 for a non-admin member', async () => {
    notAdmin = true;
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'txn-1' }) });

    expect(res.status).toBe(403);
    expect(updateCalls).toBe(0);
  });

  it('refuses to refund an already-refunded transaction', async () => {
    reset({ status: 'refunded' });
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'txn-1' }) });

    expect(res.status).toBe(400);
    expect(updateCalls).toBe(0);
  });

  it('refuses to refund a pending transaction', async () => {
    reset({ status: 'pending' });
    const { POST } = await import('@/app/api/payments/transactions/[id]/refund/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'txn-1' }) });

    expect(res.status).toBe(400);
    expect(updateCalls).toBe(0);
  });
});
