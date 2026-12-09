import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'admin-1', email: 'admin@example.com' };
let isAdmin = true;
let auditRows: any[] = [
  {
    id: 'log-1',
    admin_id: 'admin-1',
    action: 'payout.update_status',
    target_type: 'payout_request',
    target_id: 'payout-1',
    target_email: null,
    details: { status: 'paid' },
    ip_address: '1.2.3.4',
    created_at: '2026-01-02T00:00:00Z',
  },
];
let eqCalls: Array<[string, unknown]> = [];
let ltCalls: Array<[string, unknown]> = [];
let limitCalls: number[] = [];

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      rpc: (fn: string) => {
        if (fn === 'get_platform_admin_status') {
          return Promise.resolve({ data: { isCurrentUserAdmin: isAdmin, hasAnyAdmin: true }, error: null });
        }
        throw new Error(`unexpected rpc ${fn}`);
      },
      from(table: string) {
        if (table !== 'platform_audit_log') throw new Error(`unexpected table ${table}`);
        const builder: any = {
          select() {
            return builder;
          },
          order() {
            return builder;
          },
          eq(col: string, value: unknown) {
            eqCalls.push([col, value]);
            return builder;
          },
          lt(col: string, value: unknown) {
            ltCalls.push([col, value]);
            return builder;
          },
          limit(n: number) {
            limitCalls.push(n);
            return Promise.resolve({ data: auditRows, error: null });
          },
        };
        return builder;
      },
    }),
}));

function makeGetRequest(qs = '') {
  return new NextRequest(`http://localhost/api/admin/audit-log${qs}`);
}

describe('Platform audit log admin route', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    eqCalls = [];
    ltCalls = [];
    limitCalls = [];
  });

  it('rejects an unauthenticated request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/admin/audit-log/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("REGRESSION: a non-admin user can't list the audit log", async () => {
    isAdmin = false;
    const { GET } = await import('@/app/api/admin/audit-log/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(403);
  });

  it('lists audit log entries for an admin with a default limit', async () => {
    const { GET } = await import('@/app/api/admin/audit-log/route');
    const res = await GET(makeGetRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(limitCalls).toEqual([50]);
  });

  it('applies action and target_type filters', async () => {
    const { GET } = await import('@/app/api/admin/audit-log/route');
    await GET(makeGetRequest('?action=payout.update_status&target_type=payout_request&limit=10'));
    expect(eqCalls).toEqual([
      ['action', 'payout.update_status'],
      ['target_type', 'payout_request'],
    ]);
    expect(limitCalls).toEqual([10]);
  });

  it('caps the limit at 200', async () => {
    const { GET } = await import('@/app/api/admin/audit-log/route');
    await GET(makeGetRequest('?limit=5000'));
    expect(limitCalls).toEqual([200]);
  });

  it('applies a before cursor for pagination', async () => {
    const { GET } = await import('@/app/api/admin/audit-log/route');
    await GET(makeGetRequest('?before=2026-01-02T00:00:00Z'));
    expect(ltCalls).toEqual([['created_at', '2026-01-02T00:00:00Z']]);
  });
});
