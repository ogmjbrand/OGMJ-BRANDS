import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };

let entriesSelectResult: { data: unknown; error: unknown } = {
  data: [{ id: 'entry-1', business_id: 'biz-1', title: 'Launch teaser', scheduled_at: '2026-12-10T10:00:00Z' }],
  error: null,
};
let entryInsertResult: { data: unknown; error: unknown } = {
  data: { id: 'entry-new', business_id: 'biz-1', title: 'New entry' },
  error: null,
};
let entryUpdateResult: { data: unknown; error: unknown } = {
  data: { id: 'entry-1', business_id: 'biz-1', title: 'Updated entry' },
  error: null,
};
let entryDeleteResult: { error: unknown } = { error: null };
let campaignsListResult: { data: unknown; error: unknown } = {
  data: [{ id: 'campaign-1', name: 'Holiday push' }],
  error: null,
};

let insertedEntry: any = null;
let updatedEntryValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'content_calendar') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          gte() {
            return this;
          },
          lte() {
            return this;
          },
          async order() {
            return entriesSelectResult;
          },
          insert(values: any) {
            insertedEntry = values;
            return {
              select() {
                return this;
              },
              async single() {
                return entryInsertResult;
              },
            };
          },
          update(values: any) {
            updatedEntryValues = values;
            return {
              eq(key: string, value: unknown) {
                updateEqCalls.push([key, value]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return entryUpdateResult;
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
                resolve(entryDeleteResult);
              },
            };
          },
        };
      }
      if (table === 'campaigns') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          async order() {
            return campaignsListResult;
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import {
  listContentCalendarEntries,
  createContentCalendarEntry,
  updateContentCalendarEntry,
  deleteContentCalendarEntry,
  listCampaignsForPicker,
} from '@/lib/services/content-calendar.service';

describe('content calendar service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    entriesSelectResult = {
      data: [{ id: 'entry-1', business_id: 'biz-1', title: 'Launch teaser', scheduled_at: '2026-12-10T10:00:00Z' }],
      error: null,
    };
    entryInsertResult = { data: { id: 'entry-new', business_id: 'biz-1', title: 'New entry' }, error: null };
    entryUpdateResult = { data: { id: 'entry-1', business_id: 'biz-1', title: 'Updated entry' }, error: null };
    entryDeleteResult = { error: null };
    campaignsListResult = { data: [{ id: 'campaign-1', name: 'Holiday push' }], error: null };
    insertedEntry = null;
    updatedEntryValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists calendar entries for a business', async () => {
    const result = await listContentCalendarEntries('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].title).toBe('Launch teaser');
  });

  it('creates an entry scoped to the business and author', async () => {
    const result = await createContentCalendarEntry('biz-1', {
      title: 'New entry',
      scheduled_at: '2026-12-11T10:00:00Z',
    });
    expect(result.success).toBe(true);
    expect(insertedEntry).toMatchObject({ business_id: 'biz-1', created_by: 'user-1', campaign_id: null });
  });

  it('fails to create when the user is signed out', async () => {
    currentUser = null;
    const result = await createContentCalendarEntry('biz-1', { title: 'New entry', scheduled_at: '2026-12-11T10:00:00Z' });
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('UNAUTHORIZED');
    expect(insertedEntry).toBeNull();
  });

  it('scopes update to both the entry id and business id (regression)', async () => {
    const result = await updateContentCalendarEntry('biz-1', 'entry-1', { status: 'scheduled' });
    expect(result.success).toBe(true);
    expect(updatedEntryValues).toMatchObject({ status: 'scheduled' });
    expect(updateEqCalls).toEqual([
      ['id', 'entry-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('scopes delete to both the entry id and business id (regression)', async () => {
    const result = await deleteContentCalendarEntry('biz-1', 'entry-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'entry-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('lists campaigns for the picker', async () => {
    const result = await listCampaignsForPicker('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'campaign-1', name: 'Holiday push' }]);
  });
});
