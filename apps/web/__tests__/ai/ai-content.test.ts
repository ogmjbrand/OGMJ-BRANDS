import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'content-1', tool: 'ceo', is_saved: true }],
  error: null,
};
let insertResult: { data: unknown; error: unknown } = {
  data: { id: 'content-new', tool: 'ceo', is_saved: true },
  error: null,
};
let updateResult: { data: unknown; error: unknown } = {
  data: { id: 'content-1', rating: 5 },
  error: null,
};
let deleteResult: { error: unknown } = { error: null };

let insertValues: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];
let listEqCalls: Array<[string, unknown]> = [];
let listContainsCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'ai_content') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          listEqCalls.push([key, value]);
          return this;
        },
        contains(key: string, value: unknown) {
          listContainsCalls.push([key, value]);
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

import { saveAIContent, listAIContent, updateAIContent, deleteAIContent } from '@/lib/services/ai-content.service';

describe('ai-content.service', () => {
  beforeEach(() => {
    listResult = { data: [{ id: 'content-1', tool: 'ceo', is_saved: true }], error: null };
    insertResult = { data: { id: 'content-new', tool: 'ceo', is_saved: true }, error: null };
    updateResult = { data: { id: 'content-1', rating: 5 }, error: null };
    deleteResult = { error: null };
    insertValues = null;
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
    listEqCalls = [];
    listContainsCalls = [];
  });

  it('saves content with is_saved true and defaults', async () => {
    const result = await saveAIContent('biz-1', 'user-1', {
      tool: 'ceo',
      prompt: 'What should I prioritize?',
      output: 'Focus on retention this quarter.',
    });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({
      business_id: 'biz-1',
      user_id: 'user-1',
      tool: 'ceo',
      category: 'general',
      is_saved: true,
      tokens_used: 0,
      tags: [],
    });
  });

  it('lists content scoped to the business, with no extra filters by default', async () => {
    const result = await listAIContent('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(listEqCalls).toEqual([['business_id', 'biz-1']]);
  });

  it('applies tool, category, savedOnly, and tag filters when given', async () => {
    const result = await listAIContent('biz-1', {
      tool: 'marketing',
      category: 'campaign',
      savedOnly: true,
      tag: 'q1',
    });
    expect(result.success).toBe(true);
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['tool', 'marketing'],
      ['category', 'campaign'],
      ['is_saved', true],
    ]);
    expect(listContainsCalls).toEqual([['tags', ['q1']]]);
  });

  it('regression: update scopes by id AND business_id', async () => {
    const result = await updateAIContent('biz-1', 'content-1', { rating: 5 });
    expect(result.success).toBe(true);
    expect(updateValues).toMatchObject({ rating: 5 });
    expect(updateEqCalls).toEqual([
      ['id', 'content-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('regression: delete scopes by id AND business_id', async () => {
    const result = await deleteAIContent('biz-1', 'content-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'content-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
