import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let transactionRows: any[] = [];
let insertedRow: any = null;

function reset() {
  currentUser = { id: 'user-1', email: 'user@example.com' };
  accessCheckResult = { data: { role: 'owner' }, error: null };
  transactionRows = [];
  insertedRow = null;
}

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'business_users') {
          return {
            select() { return this; },
            eq() { return this; },
            async single() { return accessCheckResult; },
          };
        }
        if (table === 'payment_transactions') {
          return {
            select() { return this; },
            eq() { return this; },
            order() { return Promise.resolve({ data: transactionRows, error: null }); },
            insert(values: any) {
              insertedRow = { id: 'txn-new', created_at: new Date().toISOString(), ...values };
              return this;
            },
            single() { return Promise.resolve({ data: insertedRow, error: null }); },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeListRequest(params: Record<string, string>) {
  const search = new URLSearchParams(params).toString();
  return new NextRequest(`https://ogmjbrands.com/api/payments/transactions?${search}`);
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/payments/transactions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('GET /api/payments/transactions', () => {
  beforeEach(reset);

  it('lists transactions for a business member', async () => {
    transactionRows = [{ id: 't1', amount: 100 }];
    const { GET } = await import('@/app/api/payments/transactions/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toEqual(transactionRows);
  });

  it('returns 403 for a non-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/payments/transactions/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/payments/transactions/route');
    const res = await GET(makeListRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when businessId is missing', async () => {
    const { GET } = await import('@/app/api/payments/transactions/route');
    const res = await GET(makeListRequest({}));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/payments/transactions', () => {
  beforeEach(reset);

  it('records a manual payment as completed', async () => {
    const { POST } = await import('@/app/api/payments/transactions/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', amount: 5000, entityType: 'marketplace_order' }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.amount).toBe(5000);
    expect(body.data.status).toBe('completed');
    expect(body.data.provider).toBe('manual');
    expect(body.data.business_id).toBe('biz-1');
    expect(body.data.user_id).toBe('user-1');
    expect(body.data.entity_type).toBe('marketplace_order');
  });

  it('returns 400 when amount is missing', async () => {
    const { POST } = await import('@/app/api/payments/transactions/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1' }));
    expect(res.status).toBe(400);
    expect(insertedRow).toBeNull();
  });

  it('returns 400 for a non-positive amount', async () => {
    const { POST } = await import('@/app/api/payments/transactions/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', amount: -5 }));
    expect(res.status).toBe(400);
    expect(insertedRow).toBeNull();
  });

  it('returns 403 for a non-admin role', async () => {
    accessCheckResult = { data: { role: 'member' }, error: null };
    const { POST } = await import('@/app/api/payments/transactions/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', amount: 5000 }));
    expect(res.status).toBe(403);
    expect(insertedRow).toBeNull();
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/payments/transactions/route');
    const res = await POST(makePostRequest({ businessId: 'biz-1', amount: 5000 }));
    expect(res.status).toBe(401);
  });
});
