import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'test-1', name: 'Subject line test', status: 'draft' }],
  error: null,
};
let insertResult: { data: unknown; error: unknown } = {
  data: { id: 'test-new', name: 'Subject line test', status: 'draft' },
  error: null,
};
let updateResult: { data: unknown; error: unknown } = {
  data: { id: 'test-1', status: 'running' },
  error: null,
};
let deleteResult: { error: unknown } = { error: null };

let insertValues: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'ab_tests') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        order() {
          return this;
        },
        then(resolve: any) {
          resolve(listResult);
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

import { listABTests, createABTest, startABTest, stopABTest, deleteABTest } from '@/lib/services/ab-tests.service';

describe('ab-tests.service', () => {
  beforeEach(() => {
    listResult = { data: [{ id: 'test-1', name: 'Subject line test', status: 'draft' }], error: null };
    insertResult = { data: { id: 'test-new', name: 'Subject line test', status: 'draft' }, error: null };
    updateResult = { data: { id: 'test-1', status: 'running' }, error: null };
    deleteResult = { error: null };
    insertValues = null;
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists A/B tests scoped to the business', async () => {
    const result = await listABTests('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a test defaulting to draft status', async () => {
    const result = await createABTest('biz-1', {
      name: 'Subject line test',
      entity_type: 'email_subject',
      entity_id: 'email-1',
      variants: [{ name: 'A', value: 'Hey there' }, { name: 'B', value: 'Hi!' }],
    });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({ business_id: 'biz-1', status: 'draft' });
  });

  it('regression: starting a test scopes the update by id AND business_id', async () => {
    const result = await startABTest('biz-1', 'test-1');
    expect(result.success).toBe(true);
    expect(updateValues).toMatchObject({ status: 'running' });
    expect(updateEqCalls).toEqual([
      ['id', 'test-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('stopping a test with a declared winner sets status completed', async () => {
    const result = await stopABTest('biz-1', 'test-1', { winner_variant: 'A', confidence: 95 });
    expect(result.success).toBe(true);
    expect(updateValues).toMatchObject({ status: 'completed', winner_variant: 'A', confidence: 95 });
  });

  it('stopping a test with no declared winner sets status stopped', async () => {
    const result = await stopABTest('biz-1', 'test-1', {});
    expect(result.success).toBe(true);
    expect(updateValues).toMatchObject({ status: 'stopped', winner_variant: null, confidence: null });
  });

  it('regression: delete scopes by id AND business_id', async () => {
    const result = await deleteABTest('biz-1', 'test-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'test-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
