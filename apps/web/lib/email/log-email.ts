/**
 * OGMJ BRANDS — Outbound Email Log (server)
 *
 * Records a row in `email_logs` for an email sent through one of the app's
 * transactional send paths (team invites, invoice delivery, workflow
 * actions). This is deliberately separate from `email_sends`, which tracks
 * per-recipient marketing campaign sends (open/click tracking, tied to a
 * campaign_id) — `email_logs` is the generic log for everything else.
 *
 * Logging failures are caught and `console.error`'d, never thrown, so a
 * broken log write can never fail the email send it's attached to.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export interface LogEmailSendInput {
  businessId: string;
  toEmail: string;
  toName?: string | null;
  subject: string;
  template?: string | null;
  status?: "sent" | "failed";
  providerId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function logEmailSend(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  input: LogEmailSendInput
): Promise<void> {
  const { error } = await supabase.from("email_logs").insert({
    business_id: input.businessId,
    to_email: input.toEmail,
    to_name: input.toName ?? null,
    subject: input.subject,
    template: input.template ?? null,
    status: input.status ?? "sent",
    provider_id: input.providerId ?? null,
    metadata: input.metadata ?? {},
  });
  if (error) {
    console.error("Failed to write email log entry:", error);
  }
}
