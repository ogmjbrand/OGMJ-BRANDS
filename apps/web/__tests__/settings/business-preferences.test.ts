import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'row-1', business_id: 'biz-1', key: 'compact_sidebar', value: true }],
  error: null,
};
let upsertResult: { data: unknown; error: unknown } = {
  data: { id: 'row-1', business_id: 'biz-1', key: 'compact_sidebar', value: true },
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
      if (table !== 'business_settings') throw new Error(`unexpected table ${table}`);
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

import {
  listBusinessPreferences,
  setBusinessPreference,
  resetBusinessPreference,
} from '@/lib/services/business-preferences.service';

describe('business-preferences.service', () => {
  beforeEach(() => {
    listResult = { data: [{ id: 'row-1', business_id: 'biz-1', key: 'compact_sidebar', value: true }], error: null };
    upsertResult = { data: { id: 'row-1', business_id: 'biz-1', key: 'compact_sidebar', value: true }, error: null };
    deleteResult = { error: null };
    listEqCalls = [];
    upsertValues = null;
    upsertOptions = null;
    deleteEqCalls = [];
  });

  it('lists preferences scoped to the business', async () => {
    const result = await listBusinessPreferences('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(listEqCalls).toEqual([['business_id', 'biz-1']]);
  });

  it('upserts a preference on the (business_id, key) conflict target', async () => {
    const result = await setBusinessPreference('biz-1', 'compact_sidebar', true);
    expect(result.success).toBe(true);
    expect(upsertValues).toEqual({ business_id: 'biz-1', key: 'compact_sidebar', value: true });
    expect(upsertOptions).toEqual({ onConflict: 'business_id,key' });
  });

  it('regression: resetting a preference scopes delete by business_id AND key', async () => {
    const result = await resetBusinessPreference('biz-1', 'compact_sidebar');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['key', 'compact_sidebar'],
    ]);
  });
});
