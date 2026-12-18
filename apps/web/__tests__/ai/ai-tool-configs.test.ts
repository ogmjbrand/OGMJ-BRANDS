import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'cfg-1', tool_key: 'ceo', is_enabled: true, config: {} }],
  error: null,
};
let upsertResult: { data: unknown; error: unknown } = {
  data: { id: 'cfg-1', tool_key: 'ceo', is_enabled: false, config: { custom_instructions: 'Be terse.' } },
  error: null,
};
let deleteResult: { error: unknown } = { error: null };

let listEqCalls: Array<[string, unknown]> = [];
let upsertValues: any = null;
let upsertOptions: any = null;
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'ai_tool_configs') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          listEqCalls.push([key, value]);
          return this;
        },
        then(resolve: any) {
          resolve(listResult);
        },
        upsert(values: any, options: any) {
          upsertValues = values;
          upsertOptions = options;
          return {
            select() {
              return this;
            },
            async single() {
              return upsertResult;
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

import { listAIToolConfigs, upsertAIToolConfig, deleteAIToolConfig } from '@/lib/services/ai-tool-configs.service';

describe('ai-tool-configs.service', () => {
  beforeEach(() => {
    listResult = { data: [{ id: 'cfg-1', tool_key: 'ceo', is_enabled: true, config: {} }], error: null };
    upsertResult = {
      data: { id: 'cfg-1', tool_key: 'ceo', is_enabled: false, config: { custom_instructions: 'Be terse.' } },
      error: null,
    };
    deleteResult = { error: null };
    listEqCalls = [];
    upsertValues = null;
    upsertOptions = null;
    deleteEqCalls = [];
  });

  it('lists tool configs scoped to the business', async () => {
    const result = await listAIToolConfigs('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(listEqCalls).toEqual([['business_id', 'biz-1']]);
  });

  it('upserts on the (business_id, tool_key) conflict target', async () => {
    const result = await upsertAIToolConfig('biz-1', 'ceo', {
      isEnabled: false,
      config: { custom_instructions: 'Be terse.' },
    });
    expect(result.success).toBe(true);
    expect(upsertValues).toMatchObject({
      business_id: 'biz-1',
      tool_key: 'ceo',
      is_enabled: false,
      config: { custom_instructions: 'Be terse.' },
    });
    expect(upsertOptions).toEqual({ onConflict: 'business_id,tool_key' });
  });

  it('omits isEnabled/config from the patch when not provided', async () => {
    await upsertAIToolConfig('biz-1', 'ceo', {});
    expect(upsertValues).toEqual({ business_id: 'biz-1', tool_key: 'ceo' });
  });

  it('regression: deleting a config scopes by business_id AND tool_key', async () => {
    const result = await deleteAIToolConfig('biz-1', 'ceo');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['tool_key', 'ceo'],
    ]);
  });
});
