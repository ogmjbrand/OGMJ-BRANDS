import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = {
  data: [{ id: 'variant-1', name: 'Large / Red', is_default: true }],
  error: null,
};
let insertResult: { data: unknown; error: unknown } = {
  data: { id: 'variant-new', name: 'Small / Blue' },
  error: null,
};
let updateResult: { data: unknown; error: unknown } = {
  data: { id: 'variant-1', is_default: true },
  error: null,
};
let deleteResult: { error: unknown } = { error: null };

let insertValues: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];
let listEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'product_variants') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          listEqCalls.push([key, value]);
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

import {
  listProductVariants,
  createProductVariant,
  updateProductVariant,
  deleteProductVariant,
} from '@/lib/services/product-variants.service';

describe('product-variants.service', () => {
  beforeEach(() => {
    listResult = { data: [{ id: 'variant-1', name: 'Large / Red', is_default: true }], error: null };
    insertResult = { data: { id: 'variant-new', name: 'Small / Blue' }, error: null };
    updateResult = { data: { id: 'variant-1', is_default: true }, error: null };
    deleteResult = { error: null };
    insertValues = null;
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
    listEqCalls = [];
  });

  it('lists variants scoped to the business and product', async () => {
    const result = await listProductVariants('biz-1', 'product-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['product_id', 'product-1'],
    ]);
  });

  it('creates a variant scoped to the business and product', async () => {
    const result = await createProductVariant('biz-1', 'product-1', { name: 'Small / Blue' });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({ business_id: 'biz-1', product_id: 'product-1', name: 'Small / Blue' });
  });

  it('regression: update scopes by id AND business_id', async () => {
    const result = await updateProductVariant('biz-1', 'variant-1', { is_default: true });
    expect(result.success).toBe(true);
    expect(updateEqCalls).toEqual([
      ['id', 'variant-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('regression: delete scopes by id AND business_id', async () => {
    const result = await deleteProductVariant('biz-1', 'variant-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'variant-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
