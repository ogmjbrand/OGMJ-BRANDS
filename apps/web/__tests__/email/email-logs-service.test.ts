import { describe, expect, it, vi, beforeEach } from 'vitest';

let logRows: any[] = [
  { id: 'log-1', business_id: 'biz-1', to_email: 'a@example.com', subject: 'Hi', template: 'invoice_send', status: 'sent', created_at: '2026-01-01T00:00:00Z' },
];
let eqCalls: Array<[string, unknown]> = [];
let limitCalls: number[] = [];
let queryError: { message: string } | null = null;

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'email_logs') throw new Error(`unexpected table ${table}`);
      const builder: any = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        eq(col: string, val: unknown) {
          eqCalls.push([col, val]);
          return builder;
        },
        limit(n: number) {
          limitCalls.push(n);
          return Promise.resolve({ data: queryError ? null : logRows, error: queryError });
        },
      };
      return builder;
    },
  }),
}));

import { listEmailLogs } from '@/lib/services/email-logs.service';

describe('listEmailLogs', () => {
  beforeEach(() => {
    eqCalls = [];
    limitCalls = [];
    queryError = null;
    logRows = [
      { id: 'log-1', business_id: 'biz-1', to_email: 'a@example.com', subject: 'Hi', template: 'invoice_send', status: 'sent', created_at: '2026-01-01T00:00:00Z' },
    ];
  });

  it('scopes to the given business and defaults the limit to 100', async () => {
    const result = await listEmailLogs('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(eqCalls).toEqual([['business_id', 'biz-1']]);
    expect(limitCalls).toEqual([100]);
  });

  it('applies status and template filters', async () => {
    await listEmailLogs('biz-1', { status: 'failed', template: 'invoice_send', limit: 20 });
    expect(eqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['status', 'failed'],
      ['template', 'invoice_send'],
    ]);
    expect(limitCalls).toEqual([20]);
  });

  it('returns a failure APIResponse when the query errors', async () => {
    queryError = { message: 'boom' };
    const result = await listEmailLogs('biz-1');
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('boom');
  });
});
