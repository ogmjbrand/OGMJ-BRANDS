import { describe, expect, it, vi, beforeEach } from 'vitest';

let tagsRows: any[] = [
  { id: 'tag-1', business_id: 'biz-1', name: 'VIP', color: '#6366f1', created_at: '2026-01-01T00:00:00Z' },
];
let contactTagRows: any[] = [];
let dealTagRows: any[] = [];
let insertedTag: any = null;
let deletedTagCalls: Array<Record<string, unknown>> = [];
let contactTagsDeleteEq: any = null;
let contactTagsInsert: any = null;
let dealTagsDeleteEq: any = null;
let dealTagsInsert: any = null;

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve({ id: 'user-1', email: 'user@example.com' }),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'tags') {
        return {
          select() {
            return this;
          },
          eq(col: string, val: unknown) {
            (this as any)._eq = { ...((this as any)._eq || {}), [col]: val };
            return this;
          },
          order() {
            return Promise.resolve({ data: tagsRows, error: null });
          },
          insert(values: any) {
            insertedTag = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'tag-new', ...values, created_at: '2026-01-02T00:00:00Z' }, error: null };
              },
            };
          },
          delete() {
            const call: Record<string, unknown> = {};
            let pushed = false;
            return {
              eq(col: string, val: unknown) {
                call[col] = val;
                if (!pushed) {
                  deletedTagCalls.push(call);
                  pushed = true;
                }
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'contact_tags') {
        return {
          select() {
            return this;
          },
          in() {
            return Promise.resolve({ data: contactTagRows, error: null });
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                contactTagsDeleteEq = { [col]: val };
                return Promise.resolve({ error: null });
              },
            };
          },
          insert(values: any) {
            contactTagsInsert = values;
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table === 'deal_tags') {
        return {
          select() {
            return this;
          },
          in() {
            return Promise.resolve({ data: dealTagRows, error: null });
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                dealTagsDeleteEq = { [col]: val };
                return Promise.resolve({ error: null });
              },
            };
          },
          insert(values: any) {
            dealTagsInsert = values;
            return Promise.resolve({ error: null });
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import {
  listTags,
  createTag,
  deleteTag,
  listContactTagsForContacts,
  setContactTags,
  listDealTagsForDeals,
  setDealTags,
} from '@/lib/services/crm';

describe('CRM tags', () => {
  beforeEach(() => {
    tagsRows = [{ id: 'tag-1', business_id: 'biz-1', name: 'VIP', color: '#6366f1', created_at: '2026-01-01T00:00:00Z' }];
    contactTagRows = [];
    dealTagRows = [];
    insertedTag = null;
    deletedTagCalls = [];
    contactTagsDeleteEq = null;
    contactTagsInsert = null;
    dealTagsDeleteEq = null;
    dealTagsInsert = null;
  });

  it('lists a business\'s tags', async () => {
    const result = await listTags('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].name).toBe('VIP');
  });

  it('creates a tag scoped to the business', async () => {
    const result = await createTag('biz-1', { name: 'Hot lead', color: '#ef4444' });
    expect(result.success).toBe(true);
    expect(insertedTag).toMatchObject({ business_id: 'biz-1', name: 'Hot lead', color: '#ef4444' });
    expect(result.data?.id).toBe('tag-new');
  });

  it("REGRESSION: deleting a tag scopes the delete to the owning business, not just the tag id", async () => {
    const result = await deleteTag('biz-1', 'tag-1');
    expect(result.success).toBe(true);
    expect(deletedTagCalls).toEqual([{ id: 'tag-1', business_id: 'biz-1' }]);
  });

  it('maps contact tags for a set of contact ids, grouped by contact_id', async () => {
    contactTagRows = [
      { contact_id: 'contact-1', tags: { id: 'tag-1', name: 'VIP', color: '#6366f1' } },
      { contact_id: 'contact-1', tags: { id: 'tag-2', name: 'Hot', color: '#ef4444' } },
      { contact_id: 'contact-2', tags: { id: 'tag-1', name: 'VIP', color: '#6366f1' } },
    ];

    const result = await listContactTagsForContacts(['contact-1', 'contact-2']);
    expect(result.success).toBe(true);
    expect(result.data?.['contact-1']).toHaveLength(2);
    expect(result.data?.['contact-2']).toHaveLength(1);
  });

  it('returns an empty map without querying when given no contact ids', async () => {
    const result = await listContactTagsForContacts([]);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({});
  });

  it('replaces a contact\'s tags: deletes existing rows then inserts the new set', async () => {
    const result = await setContactTags('contact-1', ['tag-1', 'tag-2']);
    expect(result.success).toBe(true);
    expect(contactTagsDeleteEq).toEqual({ contact_id: 'contact-1' });
    expect(contactTagsInsert).toEqual([
      { contact_id: 'contact-1', tag_id: 'tag-1' },
      { contact_id: 'contact-1', tag_id: 'tag-2' },
    ]);
  });

  it('clearing all tags from a contact deletes without inserting', async () => {
    const result = await setContactTags('contact-1', []);
    expect(result.success).toBe(true);
    expect(contactTagsDeleteEq).toEqual({ contact_id: 'contact-1' });
    expect(contactTagsInsert).toBeNull();
  });

  it('maps deal tags for a set of deal ids, grouped by deal_id', async () => {
    dealTagRows = [{ deal_id: 'deal-1', tags: { id: 'tag-1', name: 'VIP', color: '#6366f1' } }];
    const result = await listDealTagsForDeals(['deal-1']);
    expect(result.success).toBe(true);
    expect(result.data?.['deal-1']).toHaveLength(1);
  });

  it("replaces a deal's tags: deletes existing rows then inserts the new set", async () => {
    const result = await setDealTags('deal-1', ['tag-1']);
    expect(result.success).toBe(true);
    expect(dealTagsDeleteEq).toEqual({ deal_id: 'deal-1' });
    expect(dealTagsInsert).toEqual([{ deal_id: 'deal-1', tag_id: 'tag-1' }]);
  });
});
