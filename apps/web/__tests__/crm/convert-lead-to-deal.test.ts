import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let contactInsertResult: { data: unknown; error: unknown } = {
  data: { id: 'contact-new', first_name: 'Jane' },
  error: null,
};
let dealInsertResult: { data: unknown; error: unknown } = {
  data: { id: 'deal-1', contact_id: 'contact-new', title: 'Jane — Acme', value: 500 },
  error: null,
};
let pipelineResult: { data: unknown; error: unknown } = { data: { id: 'pipeline-1' }, error: null };
let stageResult: { data: unknown; error: unknown } = { data: { id: 'stage-1', name: 'New' }, error: null };
let leadUpdateResult: { error: unknown } = { error: null };

let insertedContact: any = null;
let insertedDeal: any = null;
let leadUpdateValues: any = null;
let leadUpdateEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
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
      if (table === 'pipelines') {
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
          limit() {
            return this;
          },
          async maybeSingle() {
            return pipelineResult;
          },
        };
      }
      if (table === 'pipeline_stages') {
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
          limit() {
            return this;
          },
          async maybeSingle() {
            return stageResult;
          },
        };
      }
      if (table === 'deals') {
        return {
          insert(values: any) {
            insertedDeal = values;
            return {
              select() {
                return this;
              },
              async single() {
                return dealInsertResult;
              },
            };
          },
        };
      }
      if (table === 'leads') {
        return {
          update(values: any) {
            leadUpdateValues = values;
            return {
              eq(key: string, value: unknown) {
                leadUpdateEqCalls.push([key, value]);
                return this;
              },
              then(resolve: any) {
                resolve(leadUpdateResult);
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import { convertLeadToDeal } from '@/lib/services/crm';

describe('convertLeadToDeal', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    contactInsertResult = { data: { id: 'contact-new', first_name: 'Jane' }, error: null };
    dealInsertResult = {
      data: { id: 'deal-1', contact_id: 'contact-new', title: 'Jane — Acme', value: 500 },
      error: null,
    };
    pipelineResult = { data: { id: 'pipeline-1' }, error: null };
    stageResult = { data: { id: 'stage-1', name: 'New' }, error: null };
    leadUpdateResult = { error: null };
    insertedContact = null;
    insertedDeal = null;
    leadUpdateValues = null;
    leadUpdateEqCalls = [];
  });

  it('creates a contact from the lead when it has none, then a deal, then marks it converted', async () => {
    const result = await convertLeadToDeal(
      'biz-1',
      { id: 'lead-1', contact_id: null, first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com', company: 'Acme' },
      { title: 'Jane — Acme', value: 500 }
    );

    expect(result.success).toBe(true);
    expect(insertedContact).toMatchObject({ business_id: 'biz-1', first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com', company_name: 'Acme' });
    expect(insertedDeal).toMatchObject({ business_id: 'biz-1', contact_id: 'contact-new', title: 'Jane — Acme', value: 500 });
    expect(leadUpdateValues).toMatchObject({ status: 'converted', contact_id: 'contact-new' });
    expect(leadUpdateEqCalls).toEqual([['id', 'lead-1'], ['business_id', 'biz-1']]);
  });

  it('reuses an existing contact_id without creating a new contact', async () => {
    const result = await convertLeadToDeal(
      'biz-1',
      { id: 'lead-1', contact_id: 'contact-existing', first_name: 'Jane' },
      { title: 'Deal', value: 100 }
    );

    expect(result.success).toBe(true);
    expect(insertedContact).toBeNull();
    expect(insertedDeal).toMatchObject({ contact_id: 'contact-existing' });
    expect(leadUpdateValues).toMatchObject({ contact_id: 'contact-existing' });
  });

  it('returns a failure and never creates a deal if contact creation fails', async () => {
    contactInsertResult = { data: null, error: new Error('contact insert failed') };

    const result = await convertLeadToDeal('biz-1', { id: 'lead-1', contact_id: null }, { title: 'Deal', value: 100 });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('contact insert failed');
    expect(insertedDeal).toBeNull();
    expect(leadUpdateValues).toBeNull();
  });

  it('returns a failure and never updates the lead if deal creation fails', async () => {
    dealInsertResult = { data: null, error: new Error('deal insert failed') };

    const result = await convertLeadToDeal('biz-1', { id: 'lead-1', contact_id: 'contact-existing' }, { title: 'Deal', value: 100 });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('deal insert failed');
    expect(leadUpdateValues).toBeNull();
  });

  it('surfaces a partial-failure error if the deal is created but the lead update fails', async () => {
    leadUpdateResult = { error: { message: 'lead update failed' } };

    const result = await convertLeadToDeal('biz-1', { id: 'lead-1', contact_id: 'contact-existing' }, { title: 'Deal', value: 100 });

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('CONVERT_LEAD_PARTIAL');
    expect(result.error?.message).toMatch(/Deal created/);
  });
});
