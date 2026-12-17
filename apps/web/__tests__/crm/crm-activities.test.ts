import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let listResult: { data: unknown; error: unknown } = { data: [{ id: 'act-1', title: 'Called' }], error: null };
let insertResult: { data: unknown; error: unknown } = { data: { id: 'act-new', title: 'Called' }, error: null };
let deleteResult: { error: unknown } = { error: null };

let listEqCalls: Array<[string, unknown]> = [];
let insertedValues: any = null;
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'crm_activities') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          listEqCalls.push([key, value]);
          return this;
        },
        order() {
          return Promise.resolve(listResult);
        },
        insert(values: any) {
          insertedValues = values;
          return {
            select() {
              return this;
            },
            async single() {
              return insertResult;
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

import { listCRMActivities, createCRMActivity, deleteCRMActivity } from '@/lib/services/crm-activities.service';

describe('crm-activities.service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listResult = { data: [{ id: 'act-1', title: 'Called' }], error: null };
    insertResult = { data: { id: 'act-new', title: 'Called' }, error: null };
    deleteResult = { error: null };
    listEqCalls = [];
    insertedValues = null;
    deleteEqCalls = [];
  });

  describe('listCRMActivities', () => {
    it('always scopes by business_id and applies contact_id when given', async () => {
      const result = await listCRMActivities('biz-1', { contactId: 'contact-1' });

      expect(result.success).toBe(true);
      expect(listEqCalls).toEqual([
        ['business_id', 'biz-1'],
        ['contact_id', 'contact-1'],
      ]);
    });

    it('applies deal_id when given instead of contact_id', async () => {
      const result = await listCRMActivities('biz-1', { dealId: 'deal-1' });

      expect(result.success).toBe(true);
      expect(listEqCalls).toEqual([
        ['business_id', 'biz-1'],
        ['deal_id', 'deal-1'],
      ]);
    });

    it('applies both filters when both are given', async () => {
      await listCRMActivities('biz-1', { contactId: 'contact-1', dealId: 'deal-1' });

      expect(listEqCalls).toEqual([
        ['business_id', 'biz-1'],
        ['contact_id', 'contact-1'],
        ['deal_id', 'deal-1'],
      ]);
    });

    it('returns a failure when the query errors', async () => {
      listResult = { data: null, error: new Error('list failed') };

      const result = await listCRMActivities('biz-1', {});

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('list failed');
    });
  });

  describe('createCRMActivity', () => {
    it('inserts with the current user id and given fields', async () => {
      const result = await createCRMActivity('biz-1', {
        contact_id: 'contact-1',
        type: 'note',
        title: 'Called',
        body: 'Left a voicemail',
      });

      expect(result.success).toBe(true);
      expect(insertedValues[0]).toMatchObject({
        business_id: 'biz-1',
        user_id: 'user-1',
        contact_id: 'contact-1',
        deal_id: null,
        type: 'note',
        title: 'Called',
        body: 'Left a voicemail',
      });
    });

    it('inserts a null user_id when there is no current user', async () => {
      currentUser = null;

      await createCRMActivity('biz-1', { type: 'note', title: 'Called' });

      expect(insertedValues[0]).toMatchObject({ user_id: null });
    });

    it('returns a failure when the insert errors', async () => {
      insertResult = { data: null, error: new Error('insert failed') };

      const result = await createCRMActivity('biz-1', { type: 'note', title: 'Called' });

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('insert failed');
    });
  });

  describe('deleteCRMActivity', () => {
    it('scopes the delete by id AND business_id', async () => {
      const result = await deleteCRMActivity('biz-1', 'act-1');

      expect(result.success).toBe(true);
      expect(deleteEqCalls).toEqual([
        ['id', 'act-1'],
        ['business_id', 'biz-1'],
      ]);
    });

    it('returns a failure when the delete query errors', async () => {
      deleteResult = { error: new Error('delete failed') };

      const result = await deleteCRMActivity('biz-1', 'act-1');

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('delete failed');
    });
  });
});
