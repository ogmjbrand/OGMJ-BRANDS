/**
 * OGMJ BRANDS — Business Preferences Service
 *
 * `business_settings` is a generic per-business key/value jsonb store that
 * has had full business-member RLS since baseline but zero consuming
 * application code. Distinct from `settings.service.ts`'s BusinessSettings
 * (which reads/writes columns on the `businesses` table itself, via
 * /api/settings/business) — this is an open-ended preferences store keyed
 * by (business_id, key).
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export interface BusinessPreferenceDef {
  key: string;
  label: string;
  description: string;
  type: "boolean" | "number" | "select" | "text";
  options?: string[];
  default: boolean | number | string;
}

/** The recognized preference keys this UI manages. Nothing else in the app reads these yet. */
export const BUSINESS_PREFERENCE_DEFS: BusinessPreferenceDef[] = [
  {
    key: "compact_sidebar",
    label: "Compact sidebar",
    description: "Use a narrower dashboard sidebar for this business.",
    type: "boolean",
    default: false,
  },
  {
    key: "week_start",
    label: "Week starts on",
    description: "Used by calendar and scheduling views.",
    type: "select",
    options: ["Sunday", "Monday"],
    default: "Sunday",
  },
  {
    key: "fiscal_year_start_month",
    label: "Fiscal year start month",
    description: "Used for financial reporting periods.",
    type: "select",
    options: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    default: "January",
  },
  {
    key: "default_invoice_due_days",
    label: "Default invoice due (days)",
    description: "Pre-fills the due date when creating a new invoice.",
    type: "number",
    default: 14,
  },
];

export interface BusinessPreferenceRow {
  id: string;
  business_id: string;
  key: string;
  value: unknown;
  created_at: string;
  updated_at: string;
}

export async function listBusinessPreferences(businessId: string): Promise<APIResponse<BusinessPreferenceRow[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("business_settings")
      .select("*")
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as BusinessPreferenceRow[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list business preferences";
    return {
      success: false,
      error: { code: "LIST_BUSINESS_PREFERENCES_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function setBusinessPreference(
  businessId: string,
  key: string,
  value: boolean | number | string
): Promise<APIResponse<BusinessPreferenceRow>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("business_settings")
      .upsert({ business_id: businessId, key, value }, { onConflict: "business_id,key" })
      .select("*")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as BusinessPreferenceRow,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save business preference";
    return {
      success: false,
      error: { code: "SET_BUSINESS_PREFERENCE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function resetBusinessPreference(businessId: string, key: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("business_settings")
      .delete()
      .eq("business_id", businessId)
      .eq("key", key);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to reset business preference";
    return {
      success: false,
      error: { code: "RESET_BUSINESS_PREFERENCE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
