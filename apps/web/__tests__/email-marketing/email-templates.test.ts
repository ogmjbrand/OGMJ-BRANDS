import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let listResult: { data: unknown; error: unknown } = { data: [{ id: 'tpl-1', name: 'Welcome' }], error: null };
let insertResult: { data: unknown; error: unknown } = { data: { id: 'tpl-new', name: 'New template' }, error: null };
let updateResult: { data: unknown; error: unknown } = { data: { id: 'tpl-1', name: 'Updated' }, error: null };
let deleteResult: { error: unknown } = { error: null };

let insertedValues: any = null;
let updatedValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'email_templates') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq() {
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

import {
  listEmailTemplates,
  createEmailTemplate,
  updateEmailTemplate,
  duplicateEmailTemplate,
  deleteEmailTemplate,
} from '@/lib/services/email-templates.service';

describe('email-templates.service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listResult = { data: [{ id: 'tpl-1', name: 'Welcome' }], error: null };
    insertResult = { data: { id: 'tpl-new', name: 'New template' }, error: null };
    updateResult = { data: { id: 'tpl-1', name: 'Updated' }, error: null };
    deleteResult = { error: null };
    insertedValues = null;
    updatedValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists templates for a business', async () => {
    const result = await listEmailTemplates('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'tpl-1', name: 'Welcome' }]);
  });

  it('creates a template with the current user as owner', async () => {
    const result = await createEmailTemplate('biz-1', {
      name: 'New template',
      subject: 'Hi there',
      htmlBody: '<p>Hello</p>',
      category: 'marketing',
    });

    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      business_id: 'biz-1',
      owner_id: 'user-1',
      name: 'New template',
      subject: 'Hi there',
      html_body: '<p>Hello</p>',
      category: 'marketing',
    });
  });

  it('fails to create a template when not signed in', async () => {
    currentUser = null;
    const result = await createEmailTemplate('biz-1', { name: 'X', subject: 'Y', htmlBody: 'Z' });
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('Not signed in');
    expect(insertedValues).toBeNull();
  });

  it('scopes an update to both the template id and the business id (regression)', async () => {
    const result = await updateEmailTemplate('biz-1', 'tpl-1', { name: 'Updated' });
    expect(result.success).toBe(true);
    expect(updatedValues).toMatchObject({ name: 'Updated' });
    expect(updateEqCalls).toEqual([
      ['id', 'tpl-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('duplicates a template by creating a copy with the same content', async () => {
    const result = await duplicateEmailTemplate('biz-1', {
      id: 'tpl-1',
      business_id: 'biz-1',
      owner_id: 'user-1',
      name: 'Welcome',
      subject: 'Hi',
      html_body: '<p>Hi</p>',
      variables: [],
      category: 'marketing',
      created_at: '',
      updated_at: '',
    });

    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({ name: 'Welcome (copy)', subject: 'Hi', html_body: '<p>Hi</p>' });
  });

  it('scopes a delete to both the template id and the business id (regression)', async () => {
    const result = await deleteEmailTemplate('biz-1', 'tpl-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'tpl-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
