/**
 * OGMJ BRANDS — Subscriber Lists Service
 *
 * `subscriber_lists` and `list_contacts` existed in the schema with full
 * RLS since baseline but had no consuming code: no page, no hooks, nothing
 * built or managed an audience segment. This gives business users a way to
 * group contacts into named lists for future use by email campaigns /
 * sequences (those features already exist and take an ad-hoc recipient
 * filter — this does not wire lists into them, since that's a change to
 * those features' own code, not to this one).
 *
 * `type` on a list can be "dynamic"/"import"/"segment", but evaluating
 * `filter_rules` to auto-populate a dynamic list isn't implemented anywhere
 * — this only builds "manual" lists (explicit add/remove of contacts).
 */

import { createClient } from "../supabase/client";
import type { APIResponse, Contact, ListContact, ListContactStatus, PaginatedResponse, SubscriberList } from "../types";

export async function listSubscriberLists(businessId: string): Promise<APIResponse<SubscriberList[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("subscriber_lists")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load subscriber lists";
    return { success: false, error: { code: "LIST_SUBSCRIBER_LISTS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function getSubscriberList(businessId: string, listId: string): Promise<APIResponse<SubscriberList>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("subscriber_lists")
      .select("*")
      .eq("id", listId)
      .eq("business_id", businessId)
      .single();

    if (error) throw error;

    return { success: true, data: data as any, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load subscriber list";
    return { success: false, error: { code: "GET_SUBSCRIBER_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createSubscriberList(
  businessId: string,
  input: { name: string; description?: string; doubleOptin?: boolean }
): Promise<APIResponse<SubscriberList>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("subscriber_lists")
      .insert({
        business_id: businessId,
        name: input.name,
        description: input.description,
        type: "manual",
        double_optin: input.doubleOptin || false,
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create subscriber list";
    return { success: false, error: { code: "CREATE_SUBSCRIBER_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateSubscriberList(
  businessId: string,
  listId: string,
  updates: Partial<{ name: string; description: string; is_active: boolean; double_optin: boolean }>
): Promise<APIResponse<SubscriberList>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("subscriber_lists")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", listId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update subscriber list";
    return { success: false, error: { code: "UPDATE_SUBSCRIBER_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteSubscriberList(businessId: string, listId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("subscriber_lists").delete().eq("id", listId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete subscriber list";
    return { success: false, error: { code: "DELETE_SUBSCRIBER_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export interface ListContactRow extends ListContact {
  contact: Contact | null;
}

export async function listContactsInList(
  listId: string,
  options?: { page?: number; pageSize?: number }
): Promise<APIResponse<PaginatedResponse<ListContactRow>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 50;
    const offset = (page - 1) * pageSize;

    const { data, error, count } = await supabase
      .from("list_contacts")
      .select("*, contact:contacts(*)", { count: "exact" })
      .eq("list_id", listId)
      .order("subscribed_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: (data as any) || [],
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load list contacts";
    return { success: false, error: { code: "LIST_CONTACTS_IN_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

async function refreshListCount(listId: string): Promise<void> {
  const supabase = createClient();
  const { count } = await supabase
    .from("list_contacts")
    .select("*", { count: "exact", head: true })
    .eq("list_id", listId)
    .eq("status", "subscribed");

  await (supabase as any).from("subscriber_lists").update({ count: count || 0 }).eq("id", listId);
}

export async function addContactsToList(listId: string, contactIds: string[]): Promise<APIResponse<null>> {
  try {
    if (contactIds.length === 0) {
      return { success: true, data: null, timestamp: new Date().toISOString() };
    }

    const supabase = createClient();
    const { error } = await (supabase as any)
      .from("list_contacts")
      .upsert(
        contactIds.map((contactId) => ({ list_id: listId, contact_id: contactId, status: "subscribed" })),
        { onConflict: "list_id,contact_id" }
      );

    if (error) throw error;

    await refreshListCount(listId);

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add contacts to list";
    return { success: false, error: { code: "ADD_CONTACTS_TO_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function removeContactFromList(listId: string, contactId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("list_contacts").delete().eq("list_id", listId).eq("contact_id", contactId);

    if (error) throw error;

    await refreshListCount(listId);

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove contact from list";
    return { success: false, error: { code: "REMOVE_CONTACT_FROM_LIST_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateListContactStatus(
  listId: string,
  contactId: string,
  status: ListContactStatus
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await (supabase as any)
      .from("list_contacts")
      .update({
        status,
        unsubscribed_at: status === "unsubscribed" ? new Date().toISOString() : null,
      })
      .eq("list_id", listId)
      .eq("contact_id", contactId);

    if (error) throw error;

    await refreshListCount(listId);

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update subscriber status";
    return { success: false, error: { code: "UPDATE_LIST_CONTACT_STATUS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
