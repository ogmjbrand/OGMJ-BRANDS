import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let listResult: { data: unknown; error: unknown } = { data: [{ id: 'note-1', content: 'Hi' }], error: null };
let insertResult: { data: unknown; error: unknown } = { data: { id: 'note-new', content: 'New note' }, error: null };
let updateResult: { data: unknown; error: unknown } = { data: { id: 'note-1', pinned: true }, error: null };
let deleteResult: { error: unknown } = { error: null };

let insertedValues: any = null;
let updatedValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];
let listEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'crm_notes') throw new Error(`unexpected table ${table}`);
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

import { listCrmNotes, createCrmNote, updateCrmNotePinned, deleteCrmNote } from '@/lib/services/crm-notes.service';

describe('crm-notes.service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listResult = { data: [{ id: 'note-1', content: 'Hi' }], error: null };
    insertResult = { data: { id: 'note-new', content: 'New note' }, error: null };
    updateResult = { data: { id: 'note-1', pinned: true }, error: null };
    deleteResult = { error: null };
    insertedValues = null;
    updatedValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
    listEqCalls = [];
  });

  it('lists notes scoped to business and contact', async () => {
    const result = await listCrmNotes('biz-1', { contactId: 'contact-1' });
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'note-1', content: 'Hi' }]);
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['contact_id', 'contact-1'],
    ]);
  });

  it('lists notes scoped to business and deal', async () => {
    await listCrmNotes('biz-1', { dealId: 'deal-1' });
    expect(listEqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['deal_id', 'deal-1'],
    ]);
  });

  it('creates a note with the current user as author', async () => {
    const result = await createCrmNote('biz-1', { contactId: 'contact-1' }, 'Follow up next week');
    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      business_id: 'biz-1',
      contact_id: 'contact-1',
      deal_id: null,
      user_id: 'user-1',
      content: 'Follow up next week',
    });
  });

  it('fails to create a note when not signed in', async () => {
    currentUser = null;
    const result = await createCrmNote('biz-1', { dealId: 'deal-1' }, 'x');
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('Not signed in');
    expect(insertedValues).toBeNull();
  });

  it('scopes a pin update to both the note id and the business id (regression)', async () => {
    const result = await updateCrmNotePinned('biz-1', 'note-1', true);
    expect(result.success).toBe(true);
    expect(updatedValues).toMatchObject({ pinned: true });
    expect(updateEqCalls).toEqual([
      ['id', 'note-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('scopes a delete to both the note id and the business id (regression)', async () => {
    const result = await deleteCrmNote('biz-1', 'note-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'note-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
