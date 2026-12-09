import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'buyer-1', email: 'buyer@example.com' };
let orderRow: { id: string; buyer_id: string } | null = { id: 'order-1', buyer_id: 'buyer-1' };
let insertedValues: any = null;

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'marketplace_orders') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return { data: orderRow, error: null };
            },
          };
        }
        if (table === 'order_messages') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            order() {
              return Promise.resolve({ data: [], error: null });
            },
            insert(values: any[]) {
              insertedValues = values[0];
              return {
                select() {
                  return this;
                },
                async single() {
                  return {
                    data: { id: 'msg-1', ...insertedValues, attachments: [], is_system: false, created_at: '2026-01-01T00:00:00Z' },
                    error: null,
                  };
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(method: string, body?: any) {
  return new NextRequest('http://localhost/api/marketplace/orders/order-1/messages', {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

const params = { params: Promise.resolve({ id: 'order-1' }) };

describe('Order messages route', () => {
  beforeEach(() => {
    currentUser = { id: 'buyer-1', email: 'buyer@example.com' };
    orderRow = { id: 'order-1', buyer_id: 'buyer-1' };
    insertedValues = null;
  });

  it('rejects an unauthenticated request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/marketplace/orders/[id]/messages/route');
    const res = await GET(makeRequest('GET'), params);
    expect(res.status).toBe(401);
  });

  it("REGRESSION: a user who isn't the order's buyer can't read or send messages on it", async () => {
    orderRow = { id: 'order-1', buyer_id: 'someone-else' };
    const { GET, POST } = await import('@/app/api/marketplace/orders/[id]/messages/route');

    const getRes = await GET(makeRequest('GET'), params);
    expect(getRes.status).toBe(404);

    const postRes = await POST(makeRequest('POST', { message: 'hi' }), params);
    expect(postRes.status).toBe(404);
    expect(insertedValues).toBeNull();
  });

  it('rejects an empty message', async () => {
    const { POST } = await import('@/app/api/marketplace/orders/[id]/messages/route');
    const res = await POST(makeRequest('POST', { message: '   ' }), params);
    expect(res.status).toBe(400);
  });

  it('sends a message as the authenticated buyer', async () => {
    const { POST } = await import('@/app/api/marketplace/orders/[id]/messages/route');
    const res = await POST(makeRequest('POST', { message: 'When will this be delivered?' }), params);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(insertedValues.sender_id).toBe('buyer-1');
    expect(insertedValues.order_id).toBe('order-1');
    expect(insertedValues.message).toBe('When will this be delivered?');
  });
});
