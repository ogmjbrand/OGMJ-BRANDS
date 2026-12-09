import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'int-1', type: 'call', contact_id: 'contact-1' }],
  error: null,
};
let insertResult: { data: unknown; error: unknown } = {
  data: { id: 'int-new', type: 'call', contact_id: 'contact-1' },
  error: null,
};
let updateResult: { data: unknown; error: unknown } = { data: { id: 'int-1', outcome: 'won' }, error: null };
let deleteResult: { error: unknown } = { error: null };

let insertValues: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];
let listEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'interactions') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          listEqCalls.push([key, value]);
          return this;
        },
        order(_col: string, _opts: any) {
          return Promise.resolve(listResult);
        },
        insert(values: any) {
          insertValues = values;
          return {
            select() {
              return this;
            },
            async single() {
              return insertResult;
            },
          };
        },
        update(values: any) {
          updateValues = values;
          return {
            eq(key: string, value: unknown) {
              updateEqCalls.push([key, value]);
              return this;
            },
            select() {
              return this;
            },
            async single() {
              return updateResult;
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

import { listInteractions, createInteraction, updateInteraction, deleteInteraction } from '@/lib/services/crm';

describe('crm interactions', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listResult = { data: [{ id: 'int-1', type: 'call', contact_id: 'contact-1' }], error: null };
    insertResult = { data: { id: 'int-new', type: 'call', contact_id: 'contact-1' }, error: null };
    updateResult = { data: { id: 'int-1', outcome: 'won' }, error: null };
    deleteResult = { error: null };
    insertValues = null;
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
    listEqCalls = [];
  });

  it('lists interactions scoped to the business and contact', async () => {
    const result = await listInteractions('biz-1', { contactId: 'contact-1' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['contact_id', 'contact-1'],
    ]);
  });

  it('lists interactions scoped to the business, contact AND deal when both are given', async () => {
    const result = await listInteractions('biz-1', { contactId: 'contact-1', dealId: 'deal-1' });
    expect(result.success).toBe(true);
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['contact_id', 'contact-1'],
      ['deal_id', 'deal-1'],
    ]);
  });

  it('creates an interaction stamping business_id, contact_id and created_by', async () => {
    const result = await createInteraction('biz-1', 'contact-1', { type: 'call', subject: 'Intro call' });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({
      business_id: 'biz-1',
      contact_id: 'contact-1',
      created_by: 'user-1',
      type: 'call',
      subject: 'Intro call',
    });
  });

  it('regression: update scopes by id AND business_id', async () => {
    const result = await updateInteraction('biz-1', 'int-1', { outcome: 'won' });
    expect(result.success).toBe(true);
    expect(updateValues).toMatchObject({ outcome: 'won' });
    expect(updateEqCalls).toEqual([
      ['id', 'int-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('regression: delete scopes by id AND business_id', async () => {
    const result = await deleteInteraction('biz-1', 'int-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'int-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
