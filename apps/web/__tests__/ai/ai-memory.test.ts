import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let listResult: { data: unknown; error: unknown } = { data: [{ id: 'mem-1', category: 'brand_voice', key: 'tone' }], error: null };
let insertResult: { data: unknown; error: unknown } = { data: { id: 'mem-new', category: 'brand_voice', key: 'tone' }, error: null };
let updateResult: { data: unknown; error: unknown } = { data: { id: 'mem-1', value: 'Updated' }, error: null };
let deleteResult: { error: unknown } = { error: null };

let insertedValues: any = null;
let updatedValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'ai_memory') throw new Error(`unexpected table ${table}`);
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
        update(values: any) {
          updatedValues = values;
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
        then(resolve: any) {
          resolve(listResult);
        },
      };
    },
  }),
}));

import { listAiMemory, createAiMemory, updateAiMemory, deleteAiMemory } from '@/lib/services/ai-memory.service';

describe('ai-memory.service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listResult = { data: [{ id: 'mem-1', category: 'brand_voice', key: 'tone' }], error: null };
    insertResult = { data: { id: 'mem-new', category: 'brand_voice', key: 'tone' }, error: null };
    updateResult = { data: { id: 'mem-1', value: 'Updated' }, error: null };
    deleteResult = { error: null };
    insertedValues = null;
    updatedValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists memory entries for a business', async () => {
    const result = await listAiMemory('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'mem-1', category: 'brand_voice', key: 'tone' }]);
  });

  it('creates a memory entry with the current user as author', async () => {
    const result = await createAiMemory('biz-1', { category: 'brand_voice', key: 'tone', value: 'Direct and confident' });
    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      business_id: 'biz-1',
      category: 'brand_voice',
      key: 'tone',
      value: 'Direct and confident',
      created_by: 'user-1',
    });
  });

  it('fails to create a memory entry when not signed in', async () => {
    currentUser = null;
    const result = await createAiMemory('biz-1', { category: 'x', key: 'y', value: 'z' });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('Not signed in');
    expect(insertedValues).toBeNull();
  });

  it('surfaces a friendly error on a duplicate category/key', async () => {
    insertResult = { data: null, error: { code: '23505' } };
    const result = await createAiMemory('biz-1', { category: 'brand_voice', key: 'tone', value: 'x' });
    expect(result.success).toBe(false);
    expect(result.error?.message).toMatch(/already exists/);
  });

  it('scopes an update to both the memory id and the business id (regression)', async () => {
    const result = await updateAiMemory('biz-1', 'mem-1', { value: 'Updated' });
    expect(result.success).toBe(true);
    expect(updatedValues).toMatchObject({ value: 'Updated' });
    expect(updateEqCalls).toEqual([
      ['id', 'mem-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('scopes a delete to both the memory id and the business id (regression)', async () => {
    const result = await deleteAiMemory('biz-1', 'mem-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'mem-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
