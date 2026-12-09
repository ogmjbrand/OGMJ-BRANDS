import { describe, expect, it, vi, beforeEach } from 'vitest';

let selectResult: { data: unknown; error: unknown } = { data: [{ id: 'notif-1' }], error: null };
let updateResult: { error: unknown } = { error: null };
let deleteResult: { error: unknown } = { error: null };

let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'notifications') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          if (this.__mode === 'select') return this;
          return this;
        },
        order() {
          return selectResult;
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
        delete() {
          return {
            eq(key: string, value: unknown) {
              deleteEqCalls.push([key, value]);
              return this;
            },
            then(resolve: any) {
              resolve(deleteResult);
            },
          };
        },
      };
    },
  }),
}));

import { listNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification } from '@/lib/services/notifications.service';

describe('notifications.service', () => {
  beforeEach(() => {
    selectResult = { data: [{ id: 'notif-1' }], error: null };
    updateResult = { error: null };
    deleteResult = { error: null };
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists notifications scoped to the business', async () => {
    const result = await listNotifications('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'notif-1' }]);
  });

  it('returns a failure when the list query errors', async () => {
    selectResult = { data: null, error: new Error('boom') };
    const result = await listNotifications('biz-1');
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('boom');
  });

  it('marks a single notification read, scoped by id AND business_id', async () => {
    const result = await markNotificationRead('biz-1', 'notif-1');
    expect(result.success).toBe(true);
    expect(updateValues).toEqual({ is_read: true });
    expect(updateEqCalls).toEqual([['id', 'notif-1'], ['business_id', 'biz-1']]);
  });

  it('marks all unread notifications read, scoped by business_id AND is_read=false', async () => {
    const result = await markAllNotificationsRead('biz-1');
    expect(result.success).toBe(true);
    expect(updateValues).toEqual({ is_read: true });
    expect(updateEqCalls).toEqual([['business_id', 'biz-1'], ['is_read', false]]);
  });

  it('deletes a notification, scoped by id AND business_id', async () => {
    const result = await deleteNotification('biz-1', 'notif-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([['id', 'notif-1'], ['business_id', 'biz-1']]);
  });

  it('returns a failure when the delete query errors', async () => {
    deleteResult = { error: new Error('delete failed') };
    const result = await deleteNotification('biz-1', 'notif-1');
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('delete failed');
  });
});
