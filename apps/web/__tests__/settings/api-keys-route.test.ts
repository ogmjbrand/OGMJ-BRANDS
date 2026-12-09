import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let insertedValues: any = null;
let updatedValues: any = null;
let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let businessUserRow: { role: string } | null = { role: 'owner' };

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
              return { data: businessUserRow, error: null };
            },
          };
        }
        if (table === 'api_keys') {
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
                    data: {
                      id: 'key-1',
                      name: insertedValues.name,
                      key_prefix: insertedValues.key_prefix,
                      scopes: insertedValues.scopes,
                      last_used_at: null,
                      expires_at: insertedValues.expires_at,
                      is_active: true,
                      created_at: '2026-01-01T00:00:00Z',
                    },
                    error: null,
                  };
                },
              };
            },
            update(values: any) {
              updatedValues = values;
              return this;
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(method: string, searchParams: Record<string, string>, body?: any) {
  const url = new URL('http://localhost/api/settings/api-keys');
  Object.entries(searchParams).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe('API keys route', () => {
  beforeEach(() => {
    insertedValues = null;
    updatedValues = null;
    currentUser = { id: 'user-1', email: 'user@example.com' };
    businessUserRow = { role: 'owner' };
  });

  it('rejects an unauthenticated request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/settings/api-keys/route');
    const res = await GET(makeRequest('GET', { businessId: 'biz-1' }));
    expect(res.status).toBe(401);
  });

  it('rejects creating a key for a non-admin member', async () => {
    businessUserRow = { role: 'member' };
    const { POST } = await import('@/app/api/settings/api-keys/route');
    const res = await POST(makeRequest('POST', { businessId: 'biz-1' }, { name: 'My key', scopes: ['read'] }));
    expect(res.status).toBe(403);
  });

  it('rejects an invalid scope', async () => {
    const { POST } = await import('@/app/api/settings/api-keys/route');
    const res = await POST(makeRequest('POST', { businessId: 'biz-1' }, { name: 'My key', scopes: ['superuser'] }));
    expect(res.status).toBe(400);
  });

  it('REGRESSION FIX: stores a hash of the key, never the plaintext, but returns the plaintext once', async () => {
    const { POST } = await import('@/app/api/settings/api-keys/route');
    const res = await POST(makeRequest('POST', { businessId: 'biz-1' }, { name: 'My key', scopes: ['read', 'write'] }));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(typeof body.data.plaintextKey).toBe('string');
    expect(body.data.plaintextKey.length).toBeGreaterThan(20);

    // What actually got written to the DB must not contain the plaintext key anywhere.
    expect(insertedValues.key_hash).not.toBe(body.data.plaintextKey);
    expect(JSON.stringify(insertedValues)).not.toContain(body.data.plaintextKey);
    expect(insertedValues.key_hash).toMatch(/^[a-f0-9]{64}$/); // sha256 hex digest
  });

  it('revoking a key deactivates it instead of deleting the row', async () => {
    const { DELETE } = await import('@/app/api/settings/api-keys/route');
    const res = await DELETE(makeRequest('DELETE', { businessId: 'biz-1', keyId: 'key-1' }));
    expect(res.status).toBe(200);
    expect(updatedValues.is_active).toBe(false);
  });
});
