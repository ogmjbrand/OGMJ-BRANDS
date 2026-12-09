/**
 * OGMJ BRANDS — CRM Activity Timeline Service (client)
 *
 * Generic activity-log entries for a contact or deal, distinct from the
 * freeform notes and the structured call/email/meeting interaction log
 * elsewhere in this CRM — this is a timeline of things that happened
 * (stage changes, follow-ups, completed tasks, etc.).
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";

export interface CRMActivity {
  id: string;
  business_id: string;
  contact_id: string | null;
  deal_id: string | null;
  user_id: string | null;
  type: string;
  title: string;
  body: string | null;
  outcome: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  duration_min: number | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface CreateCRMActivityInput {
  contact_id?: string;
  deal_id?: string;
  type: string;
  title: string;
  body?: string;
  outcome?: string;
  scheduled_at?: string;
  completed_at?: string;
  duration_min?: number;
}

export async function listCRMActivities(
  businessId: string,
  target: { contactId?: string; dealId?: string }
): Promise<APIResponse<CRMActivity[]>> {
  try {
    const supabase = createClient();
    let query = supabase.from("crm_activities").select("*").eq("business_id", businessId);

    if (target.contactId) query = query.eq("contact_id", target.contactId);
    if (target.dealId) query = query.eq("deal_id", target.dealId);

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: (data || []) as CRMActivity[], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load activity timeline";
    return { success: false, error: { code: "LIST_CRM_ACTIVITIES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createCRMActivity(
  businessId: string,
  input: CreateCRMActivityInput
): Promise<APIResponse<CRMActivity>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    const { data, error } = await supabase
      .from("crm_activities")
      .insert([
        {
          business_id: businessId,
          user_id: user?.id || null,
          contact_id: input.contact_id || null,
          deal_id: input.deal_id || null,
          type: input.type,
          title: input.title,
          body: input.body || null,
          outcome: input.outcome || null,
          scheduled_at: input.scheduled_at || null,
          completed_at: input.completed_at || null,
          duration_min: input.duration_min ?? null,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as CRMActivity, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to log activity";
    return { success: false, error: { code: "CREATE_CRM_ACTIVITY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteCRMActivity(businessId: string, activityId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("crm_activities")
      .delete()
      .eq("id", activityId)
      .eq("business_id", businessId);

    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete activity";
    return { success: false, error: { code: "DELETE_CRM_ACTIVITY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
