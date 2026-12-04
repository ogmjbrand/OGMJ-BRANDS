import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Twilio from 'twilio';
import { NextRequest } from 'next/server';

/**
 * Route-level behavior tests for the Twilio WhatsApp status callback
 * webhook. Mirrors the convention in
 * __tests__/payments/paystack-webhook-route.test.ts: exercise the real
 * POST handler's HTTP responses under mocked signature verification
 * and a mocked service-role client, proving the fail-closed paths and
 * the status-mapping/update-on-success path.
 */

const AUTH_TOKEN = 'test-twilio-auth-token-do-not-use-in-prod';
const APP_URL = 'https://ogmjbrands.com';

function makeRequest(formFields: Record<string, string>, signature: string | null) {
  const body = new URLSearchParams(formFields).toString();
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
  if (signature !== null) headers['x-twilio-signature'] = signature;
  return new NextRequest(`${APP_URL}/api/webhooks/twilio/whatsapp-status`, {
    method: 'POST',
    body,
    headers,
  });
}

const eqMock = vi.fn();
const updateMock = vi.fn(() => ({ eq: eqMock }));
const fromMock = vi.fn(() => ({ update: updateMock }));
const isServiceRoleConfiguredMock = vi.fn();

vi.mock('@/lib/supabase/service-role', () => ({
  isServiceRoleConfigured: () => isServiceRoleConfiguredMock(),
  createServiceRoleClient: () => ({ from: fromMock }),
}));

describe('Twilio WhatsApp status webhook route', () => {
  const originalAuthToken = process.env.TWILIO_AUTH_TOKEN;
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
    process.env.NEXT_PUBLIC_APP_URL = APP_URL;
    fromMock.mockClear();
    updateMock.mockClear();
    eqMock.mockReset();
    eqMock.mockResolvedValue({ error: null });
    isServiceRoleConfiguredMock.mockReset();
    isServiceRoleConfiguredMock.mockReturnValue(true);
  });

  afterEach(() => {
    if (originalAuthToken === undefined) delete process.env.TWILIO_AUTH_TOKEN;
    else process.env.TWILIO_AUTH_TOKEN = originalAuthToken;
    if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  });

  it('fails closed with 500 when TWILIO_AUTH_TOKEN is missing, before touching the DB', async () => {
    delete process.env.TWILIO_AUTH_TOKEN;
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const res = await POST(makeRequest({ MessageSid: 'SM1', MessageStatus: 'delivered' }, 'irrelevant'));
    expect(res.status).toBe(500);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('rejects a missing signature header with 401, before touching the DB', async () => {
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const res = await POST(makeRequest({ MessageSid: 'SM1', MessageStatus: 'delivered' }, null));
    expect(res.status).toBe(401);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid signature with 401, before touching the DB', async () => {
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const res = await POST(makeRequest({ MessageSid: 'SM1', MessageStatus: 'delivered' }, 'not-a-real-signature'));
    expect(res.status).toBe(401);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('updates whatsapp_sends to delivered when the RPC succeeds with a valid signature', async () => {
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const fields = { MessageSid: 'SM123', MessageStatus: 'delivered' };
    const url = `${APP_URL}/api/webhooks/twilio/whatsapp-status`;
    const signature = Twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, fields);

    const res = await POST(makeRequest(fields, signature));
    expect(res.status).toBe(200);
    expect(fromMock).toHaveBeenCalledWith('whatsapp_sends');
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: 'delivered' }));
    expect(eqMock).toHaveBeenCalledWith('twilio_message_sid', 'SM123');
  });

  it('maps undelivered to failed and records the error message', async () => {
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const fields = { MessageSid: 'SM456', MessageStatus: 'undelivered', ErrorCode: '63016' };
    const url = `${APP_URL}/api/webhooks/twilio/whatsapp-status`;
    const signature = Twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, fields);

    const res = await POST(makeRequest(fields, signature));
    expect(res.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'failed', error_message: 'Twilio error code 63016' })
    );
  });

  it('acknowledges (200) an intermediate status it does not persist, without touching the DB', async () => {
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const fields = { MessageSid: 'SM789', MessageStatus: 'queued' };
    const url = `${APP_URL}/api/webhooks/twilio/whatsapp-status`;
    const signature = Twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, fields);

    const res = await POST(makeRequest(fields, signature));
    expect(res.status).toBe(200);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('fails closed with 500 when the service-role client is not configured, after a valid signature', async () => {
    isServiceRoleConfiguredMock.mockReturnValue(false);
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const fields = { MessageSid: 'SM999', MessageStatus: 'delivered' };
    const url = `${APP_URL}/api/webhooks/twilio/whatsapp-status`;
    const signature = Twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, fields);

    const res = await POST(makeRequest(fields, signature));
    expect(res.status).toBe(500);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('returns a non-2xx when the DB update errors, so Twilio behavior is distinguishable from success', async () => {
    eqMock.mockResolvedValue({ error: { message: 'db error' } });
    const { POST } = await import('@/app/api/webhooks/twilio/whatsapp-status/route');
    const fields = { MessageSid: 'SM1000', MessageStatus: 'delivered' };
    const url = `${APP_URL}/api/webhooks/twilio/whatsapp-status`;
    const signature = Twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, fields);

    const res = await POST(makeRequest(fields, signature));
    expect(res.status).not.toBe(200);
  });
});
