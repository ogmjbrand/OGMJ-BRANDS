import { describe, expect, it, vi, beforeEach } from 'vitest';

let selectResult: { data: unknown; error: unknown } = { data: [{ id: 'sess-1', is_active: true }], error: null };
let updateResult: { error: unknown } = { error: null };

let orderArgs: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'user_sessions') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        order(column: string, opts: unknown) {
          orderArgs = [column, opts];
          return Promise.resolve(selectResult);
        },
        update(values: any) {
          updateValues = values;
          return {
            eq(key: string, value: unknown) {
              updateEqCalls.push([key, value]);
              return this;
            },
            then(resolve: any) {
              resolve(updateResult);
            },
          };
        },
      };
    },
  }),
}));

import { listMySessions, revokeSession } from '@/lib/services/user-sessions.service';

describe('user-sessions.service', () => {
  beforeEach(() => {
    selectResult = { data: [{ id: 'sess-1', is_active: true }], error: null };
    updateResult = { error: null };
    orderArgs = null;
    updateValues = null;
    updateEqCalls = [];
  });

  describe('listMySessions', () => {
    it('orders by last_seen_at descending, relying on RLS to scope to the current user', async () => {
      const result = await listMySessions();

      expect(result.success).toBe(true);
      expect(orderArgs).toEqual(['last_seen_at', { ascending: false, nullsFirst: false }]);
    });

    it('returns a failure when the query errors', async () => {
      selectResult = { data: null, error: new Error('list failed') };

      const result = await listMySessions();

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('list failed');
    });
  });

  describe('revokeSession', () => {
    it('marks the session inactive and sets ended_at, scoped by id', async () => {
      const result = await revokeSession('sess-1');

      expect(result.success).toBe(true);
      expect(updateValues).toMatchObject({ is_active: false });
      expect(typeof updateValues.ended_at).toBe('string');
      expect(updateEqCalls).toEqual([['id', 'sess-1']]);
    });

    it('returns a failure when the update errors', async () => {
      updateResult = { error: new Error('revoke failed') };

      const result = await revokeSession('sess-1');

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('revoke failed');
    });
  });
});
