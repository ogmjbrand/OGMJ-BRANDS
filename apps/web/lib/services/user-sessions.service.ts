/**
 * OGMJ BRANDS — Active Sessions Service (client)
 *
 * Lets a signed-in user see and revoke their own tracked sign-in sessions
 * (device/browser/location/last-seen). Scoped entirely by `user_id = auth.uid()`
 * via RLS -- no business_id is needed to list or revoke your own sessions.
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";

export interface UserSession {
  id: string;
  user_id: string;
  business_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  country: string | null;
  city: string | null;
  started_at: string | null;
  last_seen_at: string | null;
  ended_at: string | null;
  is_active: boolean | null;
  metadata: Record<string, any>;
}

export async function listMySessions(): Promise<APIResponse<UserSession[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("user_sessions")
      .select("*")
      .order("last_seen_at", { ascending: false, nullsFirst: false });

    if (error) throw error;
    return { success: true, data: (data || []) as UserSession[], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load active sessions";
    return { success: false, error: { code: "LIST_USER_SESSIONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function revokeSession(sessionId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("user_sessions")
      .update({ is_active: false, ended_at: new Date().toISOString() })
      .eq("id", sessionId);

    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to revoke session";
    return { success: false, error: { code: "REVOKE_USER_SESSION_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
