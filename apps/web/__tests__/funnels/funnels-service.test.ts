import { describe, expect, it, vi, beforeEach } from 'vitest';

let listResult: { data: unknown; error: unknown } = { data: [], error: null };
let insertResult: { data: unknown; error: unknown } = { data: null, error: null };
let updateResult: { data: unknown; error: unknown } = { data: null, error: null };
let deleteResult: { error: unknown } = { error: null };

let lastTable: string | null = null;
let insertValues: any = null;
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];
let selectEqCalls: Array<[string, unknown]> = [];
let orderCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      lastTable = table;
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          selectEqCalls.push([key, value]);
          return this;
        },
        order(key: string, opts: unknown) {
          orderCalls.push([key, opts]);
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
          const chain: any = {
            eq(key: string, value: unknown) {
              updateEqCalls.push([key, value]);
              return chain;
            },
            select() {
              return chain;
            },
            async single() {
              return updateResult;
            },
            then(resolve: any) {
              resolve(updateResult);
            },
          };
          return chain;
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
  listFunnels,
  createFunnel,
  updateFunnelStatus,
  deleteFunnel,
  listFunnelSteps,
  createFunnelStep,
  updateFunnelStep,
  deleteFunnelStep,
  reorderFunnelSteps,
  listFunnelSubmissions,
} from '@/lib/services/funnels.service';

describe('funnels.service', () => {
  beforeEach(() => {
    lastTable = null;
    listResult = { data: [{ id: 'f-1', name: 'Launch funnel', status: 'draft' }], error: null };
    insertResult = { data: { id: 'f-new', name: 'Launch funnel' }, error: null };
    updateResult = { data: { id: 'f-1', status: 'published' }, error: null };
    deleteResult = { error: null };
    insertValues = null;
    updateValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
    selectEqCalls = [];
    orderCalls = [];
  });

  it('lists funnels scoped to the business', async () => {
    const result = await listFunnels('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(lastTable).toBe('funnels');
    expect(selectEqCalls).toEqual([['business_id', 'biz-1']]);
  });

  it('creates a funnel defaulting to draft status and lead_gen type', async () => {
    const result = await createFunnel('biz-1', 'user-1', { name: 'Launch funnel' });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({
      business_id: 'biz-1',
      owner_id: 'user-1',
      name: 'Launch funnel',
      type: 'lead_gen',
      status: 'draft',
    });
  });

  it('regression: updating funnel status scopes by id AND business_id and sets published_at only when publishing', async () => {
    const result = await updateFunnelStatus('biz-1', 'f-1', 'published');
    expect(result.success).toBe(true);
    expect(updateValues.status).toBe('published');
    expect(updateValues.published_at).not.toBeNull();
    expect(updateEqCalls).toEqual([
      ['id', 'f-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('unpublishing clears published_at', async () => {
    const result = await updateFunnelStatus('biz-1', 'f-1', 'draft');
    expect(result.success).toBe(true);
    expect(updateValues.published_at).toBeNull();
  });

  it('regression: deleting a funnel scopes by id AND business_id', async () => {
    const result = await deleteFunnel('biz-1', 'f-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'f-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('lists funnel steps scoped to funnel AND business, ordered by position', async () => {
    listResult = { data: [{ id: 'step-1', position: 0 }], error: null };
    const result = await listFunnelSteps('biz-1', 'f-1');
    expect(result.success).toBe(true);
    expect(selectEqCalls).toEqual([
      ['funnel_id', 'f-1'],
      ['business_id', 'biz-1'],
    ]);
    expect(orderCalls).toEqual([['position', { ascending: true }]]);
  });

  it('creates a funnel step with the given position and defaults type to optin', async () => {
    const result = await createFunnelStep('biz-1', 'f-1', { name: 'Opt-in', slug: 'optin' }, 0);
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({
      funnel_id: 'f-1',
      business_id: 'biz-1',
      name: 'Opt-in',
      type: 'optin',
      slug: 'optin',
      position: 0,
    });
  });

  it('regression: updating a funnel step scopes by id AND business_id', async () => {
    const result = await updateFunnelStep('biz-1', 'step-1', { name: 'Renamed' });
    expect(result.success).toBe(true);
    expect(updateValues.name).toBe('Renamed');
    expect(updateEqCalls).toEqual([
      ['id', 'step-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('regression: deleting a funnel step scopes by id AND business_id', async () => {
    const result = await deleteFunnelStep('biz-1', 'step-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'step-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('reorders funnel steps by writing sequential positions scoped to id AND business_id', async () => {
    const result = await reorderFunnelSteps('biz-1', ['step-b', 'step-a']);
    expect(result.success).toBe(true);
    // Two updates happened; the eq calls across both are interleaved in order.
    expect(updateEqCalls).toEqual([
      ['id', 'step-b'],
      ['business_id', 'biz-1'],
      ['id', 'step-a'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('lists funnel submissions scoped to funnel AND business, newest first', async () => {
    listResult = { data: [{ id: 'sub-1' }], error: null };
    const result = await listFunnelSubmissions('biz-1', 'f-1');
    expect(result.success).toBe(true);
    expect(selectEqCalls).toEqual([
      ['funnel_id', 'f-1'],
      ['business_id', 'biz-1'],
    ]);
    expect(orderCalls).toEqual([['created_at', { ascending: false }]]);
  });
});
