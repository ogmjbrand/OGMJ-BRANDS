import { NextRequest, NextResponse } from 'next/server';
import Twilio from 'twilio';
import { createServiceRoleClient, isServiceRoleConfigured } from '@/lib/supabase/service-role';

/**
 * Twilio WhatsApp status callback webhook.
 *
 * Registered as `statusCallback` on every outbound send in
 * lib/whatsapp/twilio.ts. Twilio POSTs here (application/x-www-form-
 * urlencoded) as a message's delivery status progresses, independent
 * of the original send request/response.
 *
 * Authorization boundary: Twilio's request signature
 * (X-Twilio-Signature), verified with TWILIO_AUTH_TOKEN -- a separate
 * credential from the TWILIO_API_KEY_SID/SECRET pair used to send (see
 * lib/whatsapp/twilio.ts). Without TWILIO_AUTH_TOKEN configured, a
 * signature can never be verified, so this route fails closed rather
 * than trusting an unverifiable request.
 */

const STATUS_MAP: Record<string, 'sent' | 'delivered' | 'read' | 'failed'> = {
  sent: 'sent',
  delivered: 'delivered',
  read: 'read',
  failed: 'failed',
  undelivered: 'failed',
};

export async function POST(request: NextRequest) {
  try {
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const signature = request.headers.get('x-twilio-signature');

    if (!authToken) {
      return NextResponse.json(
        { error: 'Webhook signature verification is not configured (TWILIO_AUTH_TOKEN not set)' },
        { status: 500 }
      );
    }
    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
    }

    const formData = await request.formData();
    const params: Record<string, string> = {};
    for (const [key, value] of formData.entries()) {
      if (typeof value === 'string') params[key] = value;
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, '');
    const webhookUrl = `${appUrl}/api/webhooks/twilio/whatsapp-status`;

    if (!Twilio.validateRequest(authToken, signature, webhookUrl, params)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const messageSid = params.MessageSid || params.SmsSid;
    const messageStatus = (params.MessageStatus || params.SmsStatus || '').toLowerCase();

    if (!messageSid || !messageStatus) {
      // Nothing to act on -- acknowledge so Twilio doesn't retry a malformed callback forever.
      return NextResponse.json({ success: true }, { status: 200 });
    }

    const mappedStatus = STATUS_MAP[messageStatus];
    if (!mappedStatus) {
      // An intermediate status we don't persist (queued, sending, accepted, etc.) -- acknowledge, no DB write needed.
      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
    }

    const updatePayload: Record<string, unknown> = { status: mappedStatus };
    if (params.ErrorMessage) {
      updatePayload.error_message = params.ErrorMessage;
    } else if (params.ErrorCode) {
      updatePayload.error_message = `Twilio error code ${params.ErrorCode}`;
    }

    const supabase = createServiceRoleClient();
    const { error } = await (supabase as any)
      .from('whatsapp_sends')
      .update(updatePayload)
      .eq('twilio_message_sid', messageSid);

    if (error) {
      console.error('Error recording WhatsApp status callback:', error.message);
      return NextResponse.json({ error: 'Failed to record status' }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error handling Twilio WhatsApp status callback:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
