/**
 * OGMJ BRANDS — Platform Admin Audit Log (server)
 *
 * Writes a row to `platform_audit_log` for an action taken through one of
 * the admin-gated API routes. Logging failures are swallowed (and only
 * console.error'd) so a broken audit write never blocks the admin action
 * itself.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export interface LogPlatformAdminActionInput {
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  targetEmail?: string | null;
  details?: Record<string, unknown>;
  request?: NextRequest;
}

function getRequestIp(request?: NextRequest): string | null {
  if (!request) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip");
}

export async function logPlatformAdminAction(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  input: LogPlatformAdminActionInput
): Promise<void> {
  const { error } = await supabase.from("platform_audit_log").insert({
    admin_id: input.adminId,
    action: input.action,
    target_type: input.targetType,
    target_id: input.targetId ?? null,
    target_email: input.targetEmail ?? null,
    details: input.details ?? {},
    ip_address: getRequestIp(input.request),
  });
  if (error) {
    console.error("Failed to write platform audit log entry:", error);
  }
}
