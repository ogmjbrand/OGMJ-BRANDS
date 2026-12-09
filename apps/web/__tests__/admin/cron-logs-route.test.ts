import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'admin-1', email: 'admin@example.com' };
let isAdmin = true;
let logRows: any[] = [
  { id: 'log-1', job_name: 'send-reminders', status: 'success', started_at: '2026-01-01T00:00:00Z', completed_at: '2026-01-01T00:00:01Z', duration_ms: 1000, records_processed: 12, error: null, metadata: {}, created_at: '2026-01-01T00:00:01Z' },
  { id: 'log-2', job_name: 'cleanup-temp', status: 'failed', started_at: '2026-01-02T00:00:00Z', completed_at: null, duration_ms: null, records_processed: 0, error: 'timeout', metadata: {}, created_at: '2026-01-02T00:00:00Z' },
];
let appliedFilters: { jobName?: string; status?: string } = {};
let appliedLimit: number | null = null;
let deletedId: string | null = null;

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
        if (table !== 'cron_job_logs') throw new Error(`unexpected table ${table}`);
        return {
          select() {
            return this;
          },
          order() {
            return this;
          },
          eq(col: string, value: string) {
            if (col === 'job_name') appliedFilters.jobName = value;
            if (col === 'status') appliedFilters.status = value;
            return this;
          },
          limit(n: number) {
            appliedLimit = n;
            let rows = logRows;
            if (appliedFilters.jobName) rows = rows.filter((r) => r.job_name === appliedFilters.jobName);
            if (appliedFilters.status) rows = rows.filter((r) => r.status === appliedFilters.status);
            return Promise.resolve({ data: rows, error: null });
          },
          delete() {
            return {
              eq: (_col: string, id: string) => {
                deletedId = id;
                return Promise.resolve({ data: null, error: null });
              },
            };
          },
        };
      },
    }),
}));

function makeGetRequest(query = '') {
  return new NextRequest(`http://localhost/api/admin/cron-logs${query}`);
}

const idParams = { params: Promise.resolve({ id: 'log-1' }) };

describe('Cron job logs admin routes', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    appliedFilters = {};
    appliedLimit = null;
    deletedId = null;
  });

  it('rejects an unauthenticated list request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/admin/cron-logs/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("REGRESSION: a non-admin can't list cron job logs", async () => {
    isAdmin = false;
    const { GET } = await import('@/app/api/admin/cron-logs/route');
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(403);
  });

  it('lists cron job logs as an admin with a default limit', async () => {
    const { GET } = await import('@/app/api/admin/cron-logs/route');
    const res = await GET(makeGetRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(2);
    expect(appliedLimit).toBe(100);
  });

  it('applies jobName and status filters', async () => {
    const { GET } = await import('@/app/api/admin/cron-logs/route');
    const res = await GET(makeGetRequest('?jobName=send-reminders&status=success'));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe('log-1');
    expect(appliedFilters).toEqual({ jobName: 'send-reminders', status: 'success' });
  });

  it("REGRESSION: a non-admin can't delete a cron job log", async () => {
    isAdmin = false;
    const { DELETE } = await import('@/app/api/admin/cron-logs/[id]/route');
    const res = await DELETE(makeGetRequest(), idParams);
    expect(res.status).toBe(403);
    expect(deletedId).toBeNull();
  });

  it('deletes a cron job log as an admin', async () => {
    const { DELETE } = await import('@/app/api/admin/cron-logs/[id]/route');
    const res = await DELETE(makeGetRequest(), idParams);
    expect(res.status).toBe(200);
    expect(deletedId).toBe('log-1');
  });
});
