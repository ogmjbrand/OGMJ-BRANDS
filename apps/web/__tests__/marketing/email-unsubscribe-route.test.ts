import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let upsertedValues: any = null;
let upsertError: any = null;

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'email_unsubscribes') {
          return {
            upsert(values: any) {
              upsertedValues = values;
              return Promise.resolve({ data: upsertError ? null : { ...values }, error: upsertError });
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeGetRequest(url: string) {
  return new NextRequest(url);
}

function makePostRequest(body: any) {
  return new NextRequest('http://localhost/api/email/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Email unsubscribe route', () => {
  beforeEach(() => {
    upsertedValues = null;
    upsertError = null;
  });

  it('encodeUnsubscribeToken round-trips through a GET redirect without mutating data', async () => {
    const { encodeUnsubscribeToken } = await import('@/lib/email/unsubscribe-token');
    const { GET } = await import('@/app/api/email/unsubscribe/route');
    const token = encodeUnsubscribeToken('biz-1', 'buyer@example.com');

    const res = await GET(makeGetRequest(`http://localhost/api/email/unsubscribe?t=${token}`));

    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/unsubscribe');
    expect(location).toContain(encodeURIComponent('buyer@example.com'));
    // GET must never write to the DB on its own (avoids email-scanner prefetch unsubscribing someone).
    expect(upsertedValues).toBeNull();
  });

  it('rejects a GET with no token', async () => {
    const { GET } = await import('@/app/api/email/unsubscribe/route');
    const res = await GET(makeGetRequest('http://localhost/api/email/unsubscribe'));
    expect(res.status).toBe(400);
  });

  it('rejects an invalid POST token', async () => {
    const { POST } = await import('@/app/api/email/unsubscribe/route');
    const res = await POST(makePostRequest({ token: '!!!not-base64url???' }));
    expect(res.status === 400 || res.status === 500).toBe(true);
  });

  it('records an unsubscribe from a valid token', async () => {
    const { encodeUnsubscribeToken } = await import('@/lib/email/unsubscribe-token');
    const { POST } = await import('@/app/api/email/unsubscribe/route');
    const token = encodeUnsubscribeToken('biz-1', 'Buyer@Example.com');

    const res = await POST(makePostRequest({ token, reason: 'too many emails' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(upsertedValues.business_id).toBe('biz-1');
    expect(upsertedValues.email).toBe('buyer@example.com');
    expect(upsertedValues.reason).toBe('too many emails');
  });

  it('rejects a POST missing businessId/email when no token is given', async () => {
    const { POST } = await import('@/app/api/email/unsubscribe/route');
    const res = await POST(makePostRequest({ email: 'buyer@example.com' }));
    expect(res.status).toBe(400);
  });
});
