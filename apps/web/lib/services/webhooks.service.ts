/**
 * OGMJ BRANDS — Outbound Webhooks Service
 *
 * `webhooks` and `webhook_logs` existed in the schema with full RLS since
 * baseline but had no consuming code: no dashboard page, no delivery
 * mechanism, nothing ever wrote a `webhook_logs` row.
 *
 * This covers configuration CRUD and the (currently empty) delivery log
 * only. Deliberately NOT included: anything that actually sends the
 * outbound HTTP request. That needs its own design pass -- it means
 * making server-side requests to URLs business owners supply themselves
 * (an SSRF surface), signing payloads with the stored `secret`, handling
 * retries/timeouts, and wiring in event producers (e.g. "form response
 * created") to trigger it. None of that exists yet; building it without
 * a deliberate security review would be exactly the kind of unreviewed
 * widening this codebase's own service-role client docs warn against.
 * `webhook_logs` has no business-member INSERT/UPDATE policy either
 * (SELECT only), consistent with it being meant for trusted server-side
 * code to write, not the client -- another sign a dispatcher is a
 * separate, deliberate piece of work.
 */

import { createClient } from "../supabase/client";
import type { APIResponse, PaginatedResponse, Webhook, WebhookLog } from "../types";

const KNOWN_EVENTS = [
  "contact.created",
  "deal.created",
  "deal.won",
  "deal.lost",
  "invoice.paid",
  "form.response.created",
] as const;

export function listWebhookEvents(): readonly string[] {
  return KNOWN_EVENTS;
}

export async function listWebhooks(businessId: string): Promise<APIResponse<Webhook[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("webhooks")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load webhooks";
    return { success: false, error: { code: "LIST_WEBHOOKS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

function randomSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createWebhook(
  businessId: string,
  input: { name: string; url: string; events: string[] }
): Promise<APIResponse<Webhook>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("webhooks")
      .insert({
        business_id: businessId,
        name: input.name,
        url: input.url,
        events: input.events,
        secret: randomSecret(),
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create webhook";
    return { success: false, error: { code: "CREATE_WEBHOOK_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateWebhook(
  businessId: string,
  webhookId: string,
  updates: Partial<{ name: string; url: string; events: string[]; is_active: boolean }>
): Promise<APIResponse<Webhook>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("webhooks")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", webhookId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update webhook";
    return { success: false, error: { code: "UPDATE_WEBHOOK_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function regenerateWebhookSecret(businessId: string, webhookId: string): Promise<APIResponse<Webhook>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("webhooks")
      .update({ secret: randomSecret(), updated_at: new Date().toISOString() })
      .eq("id", webhookId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to regenerate secret";
    return { success: false, error: { code: "REGENERATE_WEBHOOK_SECRET_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteWebhook(businessId: string, webhookId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("webhooks").delete().eq("id", webhookId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete webhook";
    return { success: false, error: { code: "DELETE_WEBHOOK_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listWebhookLogs(
  businessId: string,
  webhookId: string,
  options?: { page?: number; pageSize?: number }
): Promise<APIResponse<PaginatedResponse<WebhookLog>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    const { data, error, count } = await supabase
      .from("webhook_logs")
      .select("*", { count: "exact" })
      .eq("business_id", businessId)
      .eq("webhook_id", webhookId)
      .order("fired_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: data || [],
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load webhook logs";
    return { success: false, error: { code: "LIST_WEBHOOK_LOGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
