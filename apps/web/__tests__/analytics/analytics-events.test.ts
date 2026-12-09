import { describe, expect, it, vi, beforeEach } from 'vitest';

let listRows: any[] = [
  { id: 'evt-1', business_id: 'biz-1', event_type: 'feature_used', event_name: 'Exported report', value: null, metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  { id: 'evt-2', business_id: 'biz-1', event_type: 'deal_won', event_name: 'Closed deal', value: 500, metadata: {}, created_at: '2026-01-02T00:00:00Z' },
];
let insertResult: { data: unknown; error: unknown } = {
  data: { id: 'evt-new', business_id: 'biz-1', event_type: 'feature_used', event_name: 'Tried thing', value: null, metadata: {}, created_at: '2026-01-03T00:00:00Z' },
  error: null,
};
let insertValues: any = null;
let appliedEq: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'analytics_events') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          appliedEq.push([key, value]);
          return this;
        },
        order() {
          return this;
        },
        limit() {
          let rows = listRows;
          const typeFilter = appliedEq.find(([k]) => k === 'event_type');
          if (typeFilter) rows = rows.filter((r) => r.event_type === typeFilter[1]);
          return Promise.resolve({ data: rows, error: null });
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
        delete() {
          return {
            eq(key: string, value: unknown) {
              deleteEqCalls.push([key, value]);
              return this;
            },
            then(resolve: any) {
              resolve({ data: null, error: null });
            },
          };
        },
      };
    },
  }),
}));

import { listAnalyticsEvents, logAnalyticsEvent, deleteAnalyticsEvent, summarizeEventTypeCounts } from '@/lib/services/analytics-events.service';

describe('analytics-events.service', () => {
  beforeEach(() => {
    appliedEq = [];
    insertValues = null;
    deleteEqCalls = [];
  });

  it('lists events scoped to the business with a default limit', async () => {
    const result = await listAnalyticsEvents('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(2);
    expect(appliedEq).toEqual([['business_id', 'biz-1']]);
  });

  it('applies an event_type filter', async () => {
    const result = await listAnalyticsEvents('biz-1', { eventType: 'deal_won' });
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].id).toBe('evt-2');
  });

  it('logs an event defaulting value/metadata when omitted', async () => {
    const result = await logAnalyticsEvent('biz-1', { eventType: 'feature_used', eventName: 'Tried thing' });
    expect(result.success).toBe(true);
    expect(insertValues).toMatchObject({ business_id: 'biz-1', event_type: 'feature_used', event_name: 'Tried thing', value: null, metadata: {} });
  });

  it('REGRESSION: delete scopes by id AND business_id', async () => {
    const result = await deleteAnalyticsEvent('biz-1', 'evt-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'evt-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('summarizeEventTypeCounts groups and sorts by count descending', () => {
    const summary = summarizeEventTypeCounts([
      { id: '1', business_id: 'b', event_type: 'a', event_name: 'x', value: null, metadata: null, created_at: null },
      { id: '2', business_id: 'b', event_type: 'b', event_name: 'y', value: null, metadata: null, created_at: null },
      { id: '3', business_id: 'b', event_type: 'a', event_name: 'z', value: null, metadata: null, created_at: null },
    ]);
    expect(summary).toEqual([
      { eventType: 'a', count: 2 },
      { eventType: 'b', count: 1 },
    ]);
  });
});
