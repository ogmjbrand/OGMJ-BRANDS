/**
 * OGMJ BRANDS — Email Unsubscribe Service (client)
 */

import type { APIResponse } from "../types";

export interface EmailUnsubscribe {
  id: string;
  business_id: string;
  email: string;
  reason: string | null;
  unsubscribed_at: string;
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

export async function listUnsubscribes(businessId: string): Promise<APIResponse<EmailUnsubscribe[]>> {
  try {
    const response = await fetch(`/api/marketing/email/unsubscribes?businessId=${encodeURIComponent(businessId)}`);
    return parseResponse(response, "LIST_UNSUBSCRIBES_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load unsubscribes";
    return { success: false, error: { code: "LIST_UNSUBSCRIBES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function removeUnsubscribe(id: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/marketing/email/unsubscribes/${id}`, { method: "DELETE" });
    return parseResponse(response, "DELETE_UNSUBSCRIBE_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove unsubscribe";
    return { success: false, error: { code: "DELETE_UNSUBSCRIBE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
