import { describe, it, expect, vi } from 'vitest';
import { logEmailSend } from '@/lib/email/log-email';

function makeSupabaseMock(insertResult: { error: { message: string } | null }) {
  const inserted: any[] = [];
  return {
    inserted,
    client: {
      from(table: string) {
        if (table !== 'email_logs') throw new Error(`unexpected table ${table}`);
        return {
          insert(values: any) {
            inserted.push(values);
            return Promise.resolve(insertResult);
          },
        };
      },
    },
  };
}

describe('logEmailSend', () => {
  it('inserts a row with the given fields, defaulting status to sent', async () => {
    const { client, inserted } = makeSupabaseMock({ error: null });
    await logEmailSend(client as any, {
      businessId: 'biz-1',
      toEmail: 'client@example.com',
      toName: 'Client Name',
      subject: 'Invoice 1',
      template: 'invoice_send',
      providerId: 'email-1',
      metadata: { invoice_id: 'inv-1' },
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      business_id: 'biz-1',
      to_email: 'client@example.com',
      to_name: 'Client Name',
      subject: 'Invoice 1',
      template: 'invoice_send',
      status: 'sent',
      provider_id: 'email-1',
      metadata: { invoice_id: 'inv-1' },
    });
  });

  it('defaults optional fields to null/{} and respects an explicit "failed" status', async () => {
    const { client, inserted } = makeSupabaseMock({ error: null });
    await logEmailSend(client as any, {
      businessId: 'biz-1',
      toEmail: 'a@example.com',
      subject: 'A subject',
      status: 'failed',
    });
    expect(inserted[0]).toMatchObject({
      to_name: null,
      template: null,
      status: 'failed',
      provider_id: null,
      metadata: {},
    });
  });

  it('REGRESSION: never throws when the insert fails, so a logging failure cannot break the email send', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = makeSupabaseMock({ error: { message: 'insert failed' } });
    await expect(
      logEmailSend(client as any, {
        businessId: 'biz-1',
        toEmail: 'a@example.com',
        subject: 'A subject',
      })
    ).resolves.toBeUndefined();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
