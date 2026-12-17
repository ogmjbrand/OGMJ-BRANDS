import { describe, expect, it, vi, beforeEach } from 'vitest';

let subscriberListsRows: any[] = [
  { id: 'list-1', business_id: 'biz-1', name: 'VIPs', description: null, type: 'manual', filter_rules: {}, count: 1, is_active: true, double_optin: false },
];
let listContactsRows: any[] = [
  { list_id: 'list-1', contact_id: 'contact-1', status: 'subscribed', subscribed_at: '2026-01-01T00:00:00Z', contact: { id: 'contact-1', email: 'a@example.com', first_name: 'A' } },
];

let insertedList: any = null;
let updatedList: { values: any; eqCalls: Array<[string, unknown]> } | null = null;
let deletedListEqCalls: Array<[string, unknown]> = [];
let upsertedListContacts: any = null;
let updatedListContactCalls: Array<{ values: any; eqCalls: Array<[string, unknown]> }> = [];
let deletedListContactEqCalls: Array<[string, unknown]> = [];
let subscriberListsCountUpdates: Array<{ values: any; eqCalls: Array<[string, unknown]> }> = [];

function applyEqFilters(rows: any[], filters: Array<[string, unknown]>) {
  return rows.filter((row) => filters.every(([col, val]) => row[col] === val));
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'subscriber_lists') {
        return {
          select() {
            const eqFilters: Array<[string, unknown]> = [];
            const builder: any = {
              eq(col: string, val: unknown) {
                eqFilters.push([col, val]);
                return builder;
              },
              order() {
                return Promise.resolve({ data: subscriberListsRows, error: null });
              },
              async single() {
                const row = applyEqFilters(subscriberListsRows, eqFilters)[0];
                return { data: row || null, error: row ? null : { message: 'not found' } };
              },
            };
            return builder;
          },
          insert(values: any) {
            insertedList = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'list-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            // Distinguish the service's own updateSubscriberList (asserted via
            // updatedList) from refreshListCount's bare `{count}` write
            // (asserted via subscriberListsCountUpdates) by shape.
            const isCountRefresh = Object.keys(values).length === 1 && 'count' in values;
            const entry = { values, eqCalls: [] as Array<[string, unknown]> };
            if (isCountRefresh) subscriberListsCountUpdates.push(entry);
            else updatedList = entry;
            const obj: any = {
              eq(col: string, val: unknown) {
                entry.eqCalls.push([col, val]);
                return obj;
              },
              select() {
                return obj;
              },
              async single() {
                return { data: { ...subscriberListsRows[0], ...values }, error: null };
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
            return obj;
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedListEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'list_contacts') {
        return {
          select(_cols: string, opts?: { head?: boolean }) {
            const eqFilters: Array<[string, unknown]> = [];
            const builder: any = {
              eq(col: string, val: unknown) {
                eqFilters.push([col, val]);
                return builder;
              },
              order() {
                return builder;
              },
              async range() {
                const filtered = applyEqFilters(listContactsRows, eqFilters);
                return { data: filtered, error: null, count: filtered.length };
              },
              then(resolve: any) {
                const filtered = applyEqFilters(listContactsRows, eqFilters);
                resolve({ data: opts?.head ? null : filtered, error: null, count: filtered.length });
              },
            };
            return builder;
          },
          upsert(rows: any) {
            upsertedListContacts = rows;
            return Promise.resolve({ error: null });
          },
          update(values: any) {
            const entry = { values, eqCalls: [] as Array<[string, unknown]> };
            updatedListContactCalls.push(entry);
            const obj: any = {
              eq(col: string, val: unknown) {
                entry.eqCalls.push([col, val]);
                return obj;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
            return obj;
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedListContactEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import {
  listSubscriberLists,
  createSubscriberList,
  updateSubscriberList,
  deleteSubscriberList,
  listContactsInList,
  addContactsToList,
  removeContactFromList,
  updateListContactStatus,
} from '@/lib/services/subscriber-lists.service';

describe('Subscriber lists service', () => {
  beforeEach(() => {
    subscriberListsRows = [
      { id: 'list-1', business_id: 'biz-1', name: 'VIPs', description: null, type: 'manual', filter_rules: {}, count: 1, is_active: true, double_optin: false },
    ];
    listContactsRows = [
      { list_id: 'list-1', contact_id: 'contact-1', status: 'subscribed', subscribed_at: '2026-01-01T00:00:00Z', contact: { id: 'contact-1', email: 'a@example.com', first_name: 'A' } },
    ];
    insertedList = null;
    updatedList = null;
    deletedListEqCalls = [];
    upsertedListContacts = null;
    updatedListContactCalls = [];
    deletedListContactEqCalls = [];
    subscriberListsCountUpdates = [];
  });

  it("lists a business's subscriber lists", async () => {
    const result = await listSubscriberLists('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a manual list scoped to the business', async () => {
    const result = await createSubscriberList('biz-1', { name: 'Newsletter' });
    expect(result.success).toBe(true);
    expect(insertedList).toMatchObject({ business_id: 'biz-1', name: 'Newsletter', type: 'manual' });
  });

  it("REGRESSION: updating a list scopes the update to the owning business, not just the list id", async () => {
    const result = await updateSubscriberList('biz-1', 'list-1', { is_active: false });
    expect(result.success).toBe(true);
    expect(updatedList?.eqCalls).toEqual([['id', 'list-1'], ['business_id', 'biz-1']]);
  });

  it("REGRESSION: deleting a list scopes the delete to the owning business, not just the list id", async () => {
    const result = await deleteSubscriberList('biz-1', 'list-1');
    expect(result.success).toBe(true);
    expect(deletedListEqCalls).toEqual([['id', 'list-1'], ['business_id', 'biz-1']]);
  });

  it('lists the contacts in a list with their joined contact record', async () => {
    const result = await listContactsInList('list-1');
    expect(result.success).toBe(true);
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.items[0].contact?.email).toBe('a@example.com');
  });

  it('adds contacts to a list and refreshes the cached subscriber count', async () => {
    const result = await addContactsToList('list-1', ['contact-2', 'contact-3']);
    expect(result.success).toBe(true);
    expect(upsertedListContacts).toEqual([
      { list_id: 'list-1', contact_id: 'contact-2', status: 'subscribed' },
      { list_id: 'list-1', contact_id: 'contact-3', status: 'subscribed' },
    ]);
    expect(subscriberListsCountUpdates).toHaveLength(1);
    expect(subscriberListsCountUpdates[0].eqCalls).toEqual([['id', 'list-1']]);
  });

  it('adding zero contacts is a no-op (no upsert call)', async () => {
    const result = await addContactsToList('list-1', []);
    expect(result.success).toBe(true);
    expect(upsertedListContacts).toBeNull();
  });

  it('removes a contact from a list and refreshes the count', async () => {
    const result = await removeContactFromList('list-1', 'contact-1');
    expect(result.success).toBe(true);
    expect(deletedListContactEqCalls).toEqual([['list_id', 'list-1'], ['contact_id', 'contact-1']]);
    expect(subscriberListsCountUpdates).toHaveLength(1);
  });

  it('updates a subscriber\'s status and stamps unsubscribed_at only when unsubscribing', async () => {
    const result = await updateListContactStatus('list-1', 'contact-1', 'unsubscribed');
    expect(result.success).toBe(true);
    expect(updatedListContactCalls[0].values.status).toBe('unsubscribed');
    expect(updatedListContactCalls[0].values.unsubscribed_at).not.toBeNull();
    expect(updatedListContactCalls[0].eqCalls).toEqual([['list_id', 'list-1'], ['contact_id', 'contact-1']]);
  });
});
