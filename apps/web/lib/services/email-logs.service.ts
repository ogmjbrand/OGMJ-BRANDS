/**
 * OGMJ BRANDS — Outbound Email Log (client)
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";

export interface EmailLogEntry {
  id: string;
  business_id: string;
  to_email: string;
  to_name: string | null;
  subject: string;
  template: string | null;
  status: string | null;
  provider_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ListEmailLogsFilters {
  status?: string;
  template?: string;
  limit?: number;
}

export async function listEmailLogs(
  businessId: string,
  filters?: ListEmailLogsFilters
): Promise<APIResponse<EmailLogEntry[]>> {
  try {
    const supabase = createClient();
    let query = supabase
      .from("email_logs")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (filters?.status) query = query.eq("status", filters.status);
    if (filters?.template) query = query.eq("template", filters.template);

    const { data, error } = await query.limit(filters?.limit ?? 100);
    if (error) {
      return { success: false, error: { code: "LIST_EMAIL_LOGS_ERROR", message: error.message }, timestamp: new Date().toISOString() };
    }
    return { success: true, data: (data ?? []) as EmailLogEntry[], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load email logs";
    return { success: false, error: { code: "LIST_EMAIL_LOGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
