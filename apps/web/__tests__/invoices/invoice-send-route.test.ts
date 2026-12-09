import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let invoiceResult: { data: unknown; error: unknown } = {
  data: {
    id: 'inv-1',
    business_id: 'biz-1',
    invoice_number: 'INV-0001',
    currency: 'NGN',
    total: 1000,
    due_date: null,
    notes: null,
    clients: { id: 'client-1', name: 'Acme', email: 'client@example.com' },
    invoice_items: [{ description: 'Service', quantity: 1, unit_price: 1000, total: 1000 }],
  },
  error: null,
};
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let businessResult: { data: unknown; error: unknown } = { data: { name: 'Acme Co' }, error: null };
let updatedInvoiceResult: { data: unknown; error: unknown } = {
  data: { id: 'inv-1', status: 'sent', sent_at: '2026-12-05T00:00:00.000Z' },
  error: null,
};
let updateCalls: any[] = [];
let resendConfigured = true;
let sendMock = vi.fn().mockResolvedValue({ data: { id: 'email-1' }, error: null });
let emailLogInserts: any[] = [];

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/email/resend', () => ({
  isResendConfigured: () => resendConfigured,
  getResendClient: () => ({ emails: { send: (...args: any[]) => sendMock(...args) } }),
  RESEND_FROM_EMAIL: 'invoices@ogmjbrands.com',
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'client_invoices') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return invoiceResult;
            },
            update(values: any) {
              updateCalls.push(values);
              return {
                eq() {
                  return this;
                },
                select() {
                  return this;
                },
                async single() {
                  return updatedInvoiceResult;
                },
              };
            },
          };
        }
        if (table === 'business_users') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return accessCheckResult;
            },
          };
        }
        if (table === 'businesses') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return businessResult;
            },
          };
        }
        if (table === 'email_logs') {
          return {
            insert(values: any) {
              emailLogInserts.push(values);
              return Promise.resolve({ data: null, error: null });
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest() {
  return new NextRequest('https://ogmjbrands.com/api/invoices/inv-1/send', { method: 'POST' });
}

describe('POST /api/invoices/[id]/send', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    invoiceResult = {
      data: {
        id: 'inv-1',
        business_id: 'biz-1',
        invoice_number: 'INV-0001',
        currency: 'NGN',
        total: 1000,
        due_date: null,
        notes: null,
        clients: { id: 'client-1', name: 'Acme', email: 'client@example.com' },
        invoice_items: [{ description: 'Service', quantity: 1, unit_price: 1000, total: 1000 }],
      },
      error: null,
    };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    businessResult = { data: { name: 'Acme Co' }, error: null };
    updatedInvoiceResult = {
      data: { id: 'inv-1', status: 'sent', sent_at: '2026-12-05T00:00:00.000Z' },
      error: null,
    };
    updateCalls = [];
    resendConfigured = true;
    sendMock = vi.fn().mockResolvedValue({ data: { id: 'email-1' }, error: null });
    emailLogInserts = [];
  });

  it('emails the client and marks the invoice sent', async () => {
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock.mock.calls[0][0]).toMatchObject({
      to: 'client@example.com',
      from: 'invoices@ogmjbrands.com',
    });
    expect(updateCalls[0]).toMatchObject({ status: 'sent' });
    expect(body.data.status).toBe('sent');
    expect(emailLogInserts).toHaveLength(1);
    expect(emailLogInserts[0]).toMatchObject({
      business_id: 'biz-1',
      to_email: 'client@example.com',
      template: 'invoice_send',
      status: 'sent',
      provider_id: 'email-1',
    });
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    expect(res.status).toBe(401);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('returns 404 when the invoice does not exist', async () => {
    invoiceResult = { data: null, error: { code: 'PGRST116' } };
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
  });

  it('returns 403 when the user lacks business access', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    expect(res.status).toBe(403);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('returns 400 when the client has no email on file', async () => {
    (invoiceResult.data as any).clients = { id: 'client-1', name: 'Acme', email: null };
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    expect(res.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('returns 503 when Resend is not configured', async () => {
    resendConfigured = false;
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    expect(res.status).toBe(503);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('returns 502 and does not flip status when the email send fails', async () => {
    sendMock = vi.fn().mockRejectedValue(new Error('resend down'));
    const { POST } = await import('@/app/api/invoices/[id]/send/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'inv-1' }) });
    expect(res.status).toBe(502);
    expect(updateCalls.length).toBe(0);
    expect(emailLogInserts).toHaveLength(0);
  });
});
