/**
 * OGMJ BRANDS — Platform Admin Service (client)
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";

export interface PlatformAdminStatus {
  hasAnyAdmin: boolean;
  isCurrentUserAdmin: boolean;
}

export async function getPlatformAdminStatus(): Promise<PlatformAdminStatus> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_platform_admin_status");
  if (error || !data) return { hasAnyAdmin: false, isCurrentUserAdmin: false };
  return data as PlatformAdminStatus;
}

export async function claimFirstPlatformAdmin(): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("claim_first_platform_admin");
  if (error) return { success: false, error: error.message };
  return data as { success: boolean; error?: string };
}

export interface AdminPayoutRequest {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: "pending" | "processing" | "paid" | "rejected";
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  notes: string | null;
  created_at: string;
  processed_at: string | null;
}

async function parseResponse<T>(response: Response, fallbackCode: string): Promise<APIResponse<T>> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      error: { code: fallbackCode, message: body?.error || "Request failed" },
      timestamp: new Date().toISOString(),
    };
  }
  return { success: true, data: body.data, timestamp: new Date().toISOString() };
}

export async function listAllPayoutRequests(): Promise<APIResponse<AdminPayoutRequest[]>> {
  try {
    const response = await fetch("/api/admin/payouts");
    return parseResponse(response, "LIST_ADMIN_PAYOUTS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load payout requests";
    return { success: false, error: { code: "LIST_ADMIN_PAYOUTS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updatePayoutRequestStatus(
  id: string,
  status: "processing" | "paid" | "rejected",
  notes?: string
): Promise<APIResponse<AdminPayoutRequest>> {
  try {
    const response = await fetch(`/api/admin/payouts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, notes }),
    });
    return parseResponse(response, "UPDATE_PAYOUT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update payout";
    return { success: false, error: { code: "UPDATE_PAYOUT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export interface PlatformSetting {
  id: string;
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string | null;
}

export async function listPlatformSettings(): Promise<APIResponse<PlatformSetting[]>> {
  try {
    const response = await fetch("/api/admin/settings");
    return parseResponse(response, "LIST_PLATFORM_SETTINGS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load platform settings";
    return { success: false, error: { code: "LIST_PLATFORM_SETTINGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createPlatformSetting(input: {
  key: string;
  value: unknown;
  description?: string;
}): Promise<APIResponse<PlatformSetting>> {
  try {
    const response = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "CREATE_PLATFORM_SETTING_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create platform setting";
    return { success: false, error: { code: "CREATE_PLATFORM_SETTING_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updatePlatformSettingValue(
  key: string,
  value: unknown,
  description?: string
): Promise<APIResponse<PlatformSetting>> {
  try {
    const response = await fetch(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value, description }),
    });
    return parseResponse(response, "UPDATE_PLATFORM_SETTING_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update platform setting";
    return { success: false, error: { code: "UPDATE_PLATFORM_SETTING_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deletePlatformSetting(key: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/admin/settings/${encodeURIComponent(key)}`, { method: "DELETE" });
    return parseResponse(response, "DELETE_PLATFORM_SETTING_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete platform setting";
    return { success: false, error: { code: "DELETE_PLATFORM_SETTING_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export interface PlatformAuditLogEntry {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  target_email: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export async function listPlatformAuditLog(filters?: {
  action?: string;
  targetType?: string;
  limit?: number;
  before?: string;
}): Promise<APIResponse<PlatformAuditLogEntry[]>> {
  try {
    const params = new URLSearchParams();
    if (filters?.action) params.set("action", filters.action);
    if (filters?.targetType) params.set("target_type", filters.targetType);
    if (filters?.limit) params.set("limit", String(filters.limit));
    if (filters?.before) params.set("before", filters.before);
    const qs = params.toString();
    const response = await fetch(`/api/admin/audit-log${qs ? `?${qs}` : ""}`);
    return parseResponse(response, "LIST_PLATFORM_AUDIT_LOG_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load platform audit log";
    return { success: false, error: { code: "LIST_PLATFORM_AUDIT_LOG_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export interface CronJobLog {
  id: string;
  job_name: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  records_processed: number | null;
  error: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

export interface ListCronJobLogsFilters {
  jobName?: string;
  status?: string;
  limit?: number;
}

export async function listCronJobLogs(filters?: ListCronJobLogsFilters): Promise<APIResponse<CronJobLog[]>> {
  try {
    const params = new URLSearchParams();
    if (filters?.jobName) params.set("jobName", filters.jobName);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.limit) params.set("limit", String(filters.limit));
    const query = params.toString();
    const response = await fetch(`/api/admin/cron-logs${query ? `?${query}` : ""}`);
    return parseResponse(response, "LIST_CRON_JOB_LOGS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load cron job logs";
    return { success: false, error: { code: "LIST_CRON_JOB_LOGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteCronJobLog(id: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/admin/cron-logs/${id}`, { method: "DELETE" });
    return parseResponse(response, "DELETE_CRON_JOB_LOG_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete cron job log";
    return { success: false, error: { code: "DELETE_CRON_JOB_LOG_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
