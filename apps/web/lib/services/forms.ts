/**
 * OGMJ BRANDS — Lead-capture Forms Service
 *
 * `forms` and `form_responses` existed in the schema with full RLS since
 * baseline but had no consuming code. This covers the business-side CRUD
 * (build a form, manage its fields, review responses, convert a response
 * to a contact). Public submission is NOT covered here — `forms` only has
 * a business-member RLS policy, no public-read policy, so a public form
 * page or submission endpoint needs either a new RLS policy or a
 * reviewed service-role route; both are out of scope for this PR.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import { createContact } from "./crm";
import type {
  APIResponse,
  PaginatedResponse,
  CrmForm,
  CrmFormResponse,
  FormField,
  FormStatus,
  Contact,
} from "../types";

export async function listForms(businessId: string): Promise<APIResponse<CrmForm[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("forms")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load forms";
    return { success: false, error: { code: "LIST_FORMS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function getForm(businessId: string, formId: string): Promise<APIResponse<CrmForm>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("forms")
      .select("*")
      .eq("id", formId)
      .eq("business_id", businessId)
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Form not found";
    return { success: false, error: { code: "GET_FORM_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createForm(
  businessId: string,
  input: { name: string; description?: string }
): Promise<APIResponse<CrmForm>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("forms")
      .insert({
        business_id: businessId,
        name: input.name,
        description: input.description,
        fields: [],
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create form";
    return { success: false, error: { code: "CREATE_FORM_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateForm(
  businessId: string,
  formId: string,
  updates: Partial<{
    name: string;
    description: string;
    fields: FormField[];
    redirect_url: string;
    status: FormStatus;
  }>
): Promise<APIResponse<CrmForm>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("forms")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", formId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update form";
    return { success: false, error: { code: "UPDATE_FORM_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteForm(businessId: string, formId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("forms").delete().eq("id", formId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete form";
    return { success: false, error: { code: "DELETE_FORM_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listFormResponses(
  businessId: string,
  formId: string,
  options?: { page?: number; pageSize?: number }
): Promise<APIResponse<PaginatedResponse<CrmFormResponse>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    const { data, error, count } = await supabase
      .from("form_responses")
      .select("*", { count: "exact" })
      .eq("business_id", businessId)
      .eq("form_id", formId)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: data || [],
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load form responses";
    return { success: false, error: { code: "LIST_FORM_RESPONSES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

// Best-effort heuristic: looks for common field keys/labels in the
// response's free-form `data` blob to seed a new contact. Does NOT write
// the resulting contact_id back onto the form_responses row -- there is
// no RLS UPDATE policy for form_responses granted to business members
// (only public INSERT + business SELECT), so that link would need a new
// migration. Out of scope here; documented for a follow-up.
export async function convertResponseToContact(
  businessId: string,
  response: CrmFormResponse
): Promise<APIResponse<Contact>> {
  const data = response.data || {};
  const findValue = (keys: string[]): string | undefined => {
    for (const [key, value] of Object.entries(data)) {
      if (typeof value !== "string" || !value.trim()) continue;
      const normalizedKey = key.toLowerCase();
      if (keys.some((k) => normalizedKey.includes(k))) return value.trim();
    }
    return undefined;
  };

  const email = findValue(["email"]);
  const phone = findValue(["phone", "tel"]);
  const fullName = findValue(["name"]);
  const [firstName, ...rest] = (fullName || "").split(" ").filter(Boolean);

  return createContact(businessId, {
    business_id: businessId,
    email,
    phone,
    first_name: firstName || findValue(["first"]),
    last_name: rest.length > 0 ? rest.join(" ") : findValue(["last"]),
    source: "api",
    metadata: { form_response_id: response.id, form_id: response.form_id },
  });
}

export function emptyFormField(): FormField {
  return { id: crypto.randomUUID(), type: "text", label: "", required: false };
}
