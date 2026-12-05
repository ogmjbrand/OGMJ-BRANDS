import { describe, expect, it, vi, beforeEach } from 'vitest';

let formsRows: any[] = [
  { id: 'form-1', business_id: 'biz-1', name: 'Contact us', fields: [], status: 'active', submissions: 0 },
];
let formResponseRows: any[] = [];
let insertedForm: any = null;
let updatedForm: { values: any; eqCalls: Array<[string, unknown]> } | null = null;
let deletedFormEqCalls: Array<[string, unknown]> = [];
let insertedContact: any = null;
let contactInsertResult: { data: unknown; error: unknown } = { data: { id: 'contact-new', first_name: 'Jane' }, error: null };

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve({ id: 'user-1', email: 'user@example.com' }),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'forms') {
        return {
          select(_cols?: string, opts?: { count?: string }) {
            (this as any)._count = opts?.count;
            return this;
          },
          eq(col: string, val: unknown) {
            (this as any)._eq = { ...((this as any)._eq || {}), [col]: val };
            return this;
          },
          order() {
            return Promise.resolve({ data: formsRows, error: null });
          },
          async single() {
            const eqs = (this as any)._eq || {};
            const row = formsRows.find((f) => f.id === eqs.id && f.business_id === eqs.business_id);
            return { data: row || null, error: row ? null : new Error('not found') };
          },
          insert(values: any) {
            insertedForm = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'form-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            updatedForm = { values, eqCalls: [] };
            return {
              eq(col: string, val: unknown) {
                updatedForm!.eqCalls.push([col, val]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return { data: { ...formsRows[0], ...values }, error: null };
              },
            };
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedFormEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'form_responses') {
        return {
          select(_cols?: string, _opts?: { count?: string }) {
            return this;
          },
          eq() {
            return this;
          },
          order() {
            return this;
          },
          async range() {
            return { data: formResponseRows, error: null, count: formResponseRows.length };
          },
        };
      }
      if (table === 'contacts') {
        return {
          insert(values: any) {
            insertedContact = values;
            return {
              select() {
                return this;
              },
              async single() {
                return contactInsertResult;
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import { listForms, createForm, updateForm, deleteForm, listFormResponses, convertResponseToContact } from '@/lib/services/forms';

describe('Forms service', () => {
  beforeEach(() => {
    formsRows = [{ id: 'form-1', business_id: 'biz-1', name: 'Contact us', fields: [], status: 'active', submissions: 0 }];
    formResponseRows = [];
    insertedForm = null;
    updatedForm = null;
    deletedFormEqCalls = [];
    insertedContact = null;
    contactInsertResult = { data: { id: 'contact-new', first_name: 'Jane' }, error: null };
  });

  it("lists a business's forms", async () => {
    const result = await listForms('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a form scoped to the business, starting with no fields', async () => {
    const result = await createForm('biz-1', { name: 'Newsletter signup' });
    expect(result.success).toBe(true);
    expect(insertedForm).toMatchObject({ business_id: 'biz-1', name: 'Newsletter signup', fields: [] });
  });

  it("REGRESSION: updating a form scopes the update to the owning business, not just the form id", async () => {
    const result = await updateForm('biz-1', 'form-1', { status: 'inactive' });
    expect(result.success).toBe(true);
    expect(updatedForm?.eqCalls).toEqual([['id', 'form-1'], ['business_id', 'biz-1']]);
  });

  it("REGRESSION: deleting a form scopes the delete to the owning business, not just the form id", async () => {
    const result = await deleteForm('biz-1', 'form-1');
    expect(result.success).toBe(true);
    expect(deletedFormEqCalls).toEqual([['id', 'form-1'], ['business_id', 'biz-1']]);
  });

  it('lists a form\'s responses', async () => {
    formResponseRows = [{ id: 'resp-1', form_id: 'form-1', business_id: 'biz-1', data: { email: 'a@b.com' }, created_at: '2026-01-01T00:00:00Z' }];
    const result = await listFormResponses('biz-1', 'form-1');
    expect(result.success).toBe(true);
    expect(result.data?.items).toHaveLength(1);
  });

  it('converts a response into a contact, extracting email/name/phone heuristically', async () => {
    const result = await convertResponseToContact('biz-1', {
      id: 'resp-1',
      form_id: 'form-1',
      business_id: 'biz-1',
      data: { 'Full Name': 'Jane Doe', 'Work Email': 'jane@example.com', Phone: '555-1234' },
      created_at: '2026-01-01T00:00:00Z',
    });

    expect(result.success).toBe(true);
    expect(insertedContact).toMatchObject({
      business_id: 'biz-1',
      email: 'jane@example.com',
      phone: '555-1234',
      first_name: 'Jane',
      last_name: 'Doe',
      source: 'api',
    });
    expect(insertedContact.metadata).toMatchObject({ form_response_id: 'resp-1', form_id: 'form-1' });
  });

  it('still creates a contact when the response has no recognizable fields', async () => {
    const result = await convertResponseToContact('biz-1', {
      id: 'resp-1',
      form_id: 'form-1',
      business_id: 'biz-1',
      data: { 'Custom Field': 'some value' },
      created_at: '2026-01-01T00:00:00Z',
    });

    expect(result.success).toBe(true);
    expect(insertedContact.email).toBeUndefined();
    // createContact() itself falls back to "Unknown" when no first_name or
    // email is available -- this just confirms the call still succeeds.
    expect(insertedContact.first_name).toBe('Unknown');
  });
});
