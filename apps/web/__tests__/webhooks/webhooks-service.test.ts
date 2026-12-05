import { describe, expect, it, vi, beforeEach } from 'vitest';

let webhooksRows: any[] = [
  { id: 'wh-1', business_id: 'biz-1', name: 'Orders', url: 'https://example.com/hook', events: ['deal.won'], is_active: true, failure_count: 0 },
];
let webhookLogRows: any[] = [];
let insertedWebhook: any = null;
let updatedWebhook: { values: any; eqCalls: Array<[string, unknown]> } | null = null;
let deletedWebhookEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'webhooks') {
        return {
          select() {
            return this;
          },
          eq(col: string, val: unknown) {
            (this as any)._eq = { ...((this as any)._eq || {}), [col]: val };
            return this;
          },
          order() {
            return Promise.resolve({ data: webhooksRows, error: null });
          },
          insert(values: any) {
            insertedWebhook = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'wh-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            updatedWebhook = { values, eqCalls: [] };
            return {
              eq(col: string, val: unknown) {
                updatedWebhook!.eqCalls.push([col, val]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return { data: { ...webhooksRows[0], ...values }, error: null };
              },
            };
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedWebhookEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'webhook_logs') {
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
          async range() {
            return { data: webhookLogRows, error: null, count: webhookLogRows.length };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import {
  listWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  regenerateWebhookSecret,
  listWebhookLogs,
} from '@/lib/services/webhooks.service';

describe('Webhooks service', () => {
  beforeEach(() => {
    webhooksRows = [
      { id: 'wh-1', business_id: 'biz-1', name: 'Orders', url: 'https://example.com/hook', events: ['deal.won'], is_active: true, failure_count: 0 },
    ];
    webhookLogRows = [];
    insertedWebhook = null;
    updatedWebhook = null;
    deletedWebhookEqCalls = [];
  });

  it("lists a business's webhooks", async () => {
    const result = await listWebhooks('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a webhook scoped to the business, with a generated secret', async () => {
    const result = await createWebhook('biz-1', { name: 'New hook', url: 'https://example.com/x', events: ['contact.created'] });
    expect(result.success).toBe(true);
    expect(insertedWebhook).toMatchObject({ business_id: 'biz-1', name: 'New hook', url: 'https://example.com/x', events: ['contact.created'] });
    expect(typeof insertedWebhook.secret).toBe('string');
    expect(insertedWebhook.secret.length).toBeGreaterThan(20);
  });

  it("REGRESSION: updating a webhook scopes the update to the owning business, not just the webhook id", async () => {
    const result = await updateWebhook('biz-1', 'wh-1', { is_active: false });
    expect(result.success).toBe(true);
    expect(updatedWebhook?.eqCalls).toEqual([['id', 'wh-1'], ['business_id', 'biz-1']]);
  });

  it('regenerating a secret produces a new value and scopes to the business', async () => {
    const result = await regenerateWebhookSecret('biz-1', 'wh-1');
    expect(result.success).toBe(true);
    expect(updatedWebhook?.eqCalls).toEqual([['id', 'wh-1'], ['business_id', 'biz-1']]);
    expect(typeof updatedWebhook?.values.secret).toBe('string');
  });

  it("REGRESSION: deleting a webhook scopes the delete to the owning business, not just the webhook id", async () => {
    const result = await deleteWebhook('biz-1', 'wh-1');
    expect(result.success).toBe(true);
    expect(deletedWebhookEqCalls).toEqual([['id', 'wh-1'], ['business_id', 'biz-1']]);
  });

  it("lists a webhook's delivery logs", async () => {
    webhookLogRows = [{ id: 'log-1', webhook_id: 'wh-1', business_id: 'biz-1', event: 'deal.won', status: 'success', fired_at: '2026-01-01T00:00:00Z' }];
    const result = await listWebhookLogs('biz-1', 'wh-1');
    expect(result.success).toBe(true);
    expect(result.data?.items).toHaveLength(1);
  });
});
