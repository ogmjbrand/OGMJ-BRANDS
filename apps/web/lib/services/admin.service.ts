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

export interface AdminKnowledgeBaseArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  is_published: boolean;
  is_featured: boolean;
  views: number;
  published_at: string | null;
  updated_at: string | null;
}

export async function listAllKnowledgeBaseArticles(): Promise<APIResponse<AdminKnowledgeBaseArticle[]>> {
  try {
    const response = await fetch("/api/admin/knowledge-base");
    return parseResponse(response, "LIST_KB_ARTICLES_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load articles";
    return { success: false, error: { code: "LIST_KB_ARTICLES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function toggleKnowledgeBaseArticlePublished(
  id: string,
  isPublished: boolean
): Promise<APIResponse<AdminKnowledgeBaseArticle>> {
  try {
    const response = await fetch(`/api/admin/knowledge-base/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_published: isPublished }),
    });
    return parseResponse(response, "UPDATE_KB_ARTICLE_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update article";
    return { success: false, error: { code: "UPDATE_KB_ARTICLE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
