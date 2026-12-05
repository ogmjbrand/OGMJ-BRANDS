/**
 * OGMJ BRANDS — CRM Notes Service
 *
 * `crm_notes` existed in the schema with full RLS since baseline, but the
 * only thing that ever wrote to it was the workflow-automation runner's
 * "add_crm_note" action (app/api/workflows/[id]/run/route.ts). There was no
 * service function, no API route, and no UI to list, create, pin, or delete
 * a note — and neither the contacts nor the deals page has a detail view,
 * so notes are managed from a panel opened directly off the list/board row.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse } from "../types";

export interface CrmNote {
  id: string;
  business_id: string;
  contact_id?: string | null;
  deal_id?: string | null;
  user_id?: string | null;
  content: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export async function listCrmNotes(
  businessId: string,
  target: { contactId?: string; dealId?: string }
): Promise<APIResponse<CrmNote[]>> {
  try {
    const supabase = createClient();
    let query = supabase
      .from("crm_notes")
      .select("*")
      .eq("business_id", businessId);

    if (target.contactId) query = query.eq("contact_id", target.contactId);
    if (target.dealId) query = query.eq("deal_id", target.dealId);

    const { data, error } = await query.order("pinned", { ascending: false }).order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: (data as any) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load notes";
    return { success: false, error: { code: "LIST_CRM_NOTES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createCrmNote(
  businessId: string,
  target: { contactId?: string; dealId?: string },
  content: string
): Promise<APIResponse<CrmNote>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();
    if (!user) throw new Error("Not signed in");

    const { data, error } = await (supabase as any)
      .from("crm_notes")
      .insert({
        business_id: businessId,
        contact_id: target.contactId || null,
        deal_id: target.dealId || null,
        user_id: user.id,
        content,
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create note";
    return { success: false, error: { code: "CREATE_CRM_NOTE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateCrmNotePinned(
  businessId: string,
  noteId: string,
  pinned: boolean
): Promise<APIResponse<CrmNote>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("crm_notes")
      .update({ pinned, updated_at: new Date().toISOString() })
      .eq("id", noteId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update note";
    return { success: false, error: { code: "UPDATE_CRM_NOTE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteCrmNote(businessId: string, noteId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("crm_notes").delete().eq("id", noteId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete note";
    return { success: false, error: { code: "DELETE_CRM_NOTE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
