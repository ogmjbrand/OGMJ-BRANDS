/**
 * OGMJ BRANDS — CRM Service
 * Last Updated: April 17, 2026
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type {
  Contact,
  Deal,
  Interaction,
  CreateContactInput,
  CreateDealInput,
  CreateSupportTicketInput,
  APIResponse,
  PaginatedResponse,
  PipelineStage,
  CrmTag,
} from "../types";

// ================================
// CONTACTS
// ================================

export async function createContact(
  businessId: string,
  input: CreateContactInput
): Promise<APIResponse<Contact>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    if (!user) {
      return {
        success: false,
        error: { code: "UNAUTHORIZED", message: "User not authenticated" },
        timestamp: new Date().toISOString(),
      };
    }

    // first_name and owner_id are NOT NULL in the canonical schema
    const { data, error } = await (supabase as any)
      .from("contacts")
      .insert({
        ...input,
        first_name:
          input.first_name || input.email?.split("@")[0] || "Unknown",
        business_id: businessId,
        owner_id: user.id,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Contact creation failed";
    return {
      success: false,
      error: { code: "CREATE_CONTACT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function getContact(
  businessId: string,
  contactId: string
): Promise<APIResponse<Contact & { interactions: Interaction[] }>> {
  try {
    const supabase = createClient();

    const { data: contact, error: contactError } = await (supabase as any)
      .from("contacts")
      .select("*")
      .eq("id", contactId)
      .eq("business_id", businessId)
      .single();

    if (contactError) throw contactError;

    const { data: interactions } = await (supabase as any)
      .from("interactions")
      .select("*")
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false });

    return {
      success: true,
      data: {
        ...(contact as any),
        interactions: interactions || [],
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch contact";
    return {
      success: false,
      error: { code: "GET_CONTACT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listContacts(
  businessId: string,
  options?: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  }
): Promise<APIResponse<PaginatedResponse<Contact>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = supabase
      .from("contacts")
      .select("*", { count: "exact" })
      .eq("business_id", businessId);

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    if (options?.search) {
      query = query.or(
        `first_name.ilike.%${options.search}%,last_name.ilike.%${options.search}%,email.ilike.%${options.search}%`
      );
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: data,
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list contacts";
    return {
      success: false,
      error: { code: "LIST_CONTACTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateContact(
  businessId: string,
  contactId: string,
  updates: Partial<Contact>
): Promise<APIResponse<Contact>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    const { data, error } = await (supabase as any)
      .from("contacts")
      .update({
        ...updates,
        updated_by: user?.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", contactId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Contact update failed";
    return {
      success: false,
      error: { code: "UPDATE_CONTACT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteContact(
  businessId: string,
  contactId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("contacts")
      .delete()
      .eq("id", contactId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Contact deletion failed";
    return {
      success: false,
      error: { code: "DELETE_CONTACT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// ================================
// DEALS
// ================================

// Fetches a business's default pipeline and its real stages (id, name,
// position, color), ordered by position. The pipeline + its stages are
// auto-created for every business by the on_business_created DB trigger,
// so this should always resolve for a valid businessId.
export async function listPipelineStages(
  businessId: string
): Promise<APIResponse<{ pipelineId: string; stages: PipelineStage[] }>> {
  try {
    const supabase = createClient();

    const { data: pipeline, error: pipelineError } = await supabase
      .from("pipelines")
      .select("id")
      .eq("business_id", businessId)
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pipelineError) throw pipelineError;
    if (!pipeline) throw new Error("No pipeline exists for this business");

    const { data: stages, error: stagesError } = await supabase
      .from("pipeline_stages")
      .select("id, name, position, color")
      .eq("pipeline_id", (pipeline as any).id)
      .order("position", { ascending: true });

    if (stagesError) throw stagesError;

    return {
      success: true,
      data: { pipelineId: (pipeline as any).id, stages: (stages as any) || [] },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch pipeline stages";
    return {
      success: false,
      error: { code: "LIST_PIPELINE_STAGES_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// Resolves a deal's canonical stage_id + display stage name together, so
// they can never drift apart: falls back to the pipeline's first stage
// (by position) when neither is specified, and always re-derives `stage`
// (the display/legacy text column) from the resolved stage_id's real name
// rather than trusting caller-supplied text.
async function resolveDealStage(
  supabase: ReturnType<typeof createClient>,
  businessId: string,
  pipelineIdInput: string | undefined,
  stageIdInput: string | undefined
): Promise<{ pipelineId: string; stageId: string; stageName: string }> {
  let pipelineId = pipelineIdInput;

  if (!pipelineId) {
    const { data: pipeline } = await supabase
      .from("pipelines")
      .select("id")
      .eq("business_id", businessId)
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle();
    pipelineId = (pipeline as any)?.id;
  }

  if (!pipelineId) {
    throw new Error("No pipeline exists for this business");
  }

  let stage: { id: string; name: string } | null = null;

  if (stageIdInput) {
    const { data } = await supabase
      .from("pipeline_stages")
      .select("id, name")
      .eq("id", stageIdInput)
      .eq("pipeline_id", pipelineId)
      .maybeSingle();
    stage = data as any;
  }

  if (!stage) {
    const { data } = await supabase
      .from("pipeline_stages")
      .select("id, name")
      .eq("pipeline_id", pipelineId)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle();
    stage = data as any;
  }

  if (!stage) {
    throw new Error("The pipeline has no stages");
  }

  return { pipelineId, stageId: stage.id, stageName: stage.name };
}

export async function createDeal(
  businessId: string,
  input: CreateDealInput
): Promise<APIResponse<Deal>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    const { pipelineId, stageId, stageName } = await resolveDealStage(
      supabase,
      businessId,
      input.pipeline_id,
      input.stage_id
    );

    const { data, error } = await (supabase as any)
      .from("deals")
      .insert({
        ...input,
        pipeline_id: pipelineId,
        stage_id: stageId,
        stage: stageName,
        business_id: businessId,
        created_by: user?.id,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deal creation failed";
    return {
      success: false,
      error: { code: "CREATE_DEAL_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// Converts a lead into a CRM contact + deal: creates a contact from the
// lead's own fields if it isn't linked to one yet, creates a deal against
// that contact, then marks the lead converted and links it to the contact.
// Leaves the lead's status untouched if the deal creation itself fails, so a
// failed conversion can be retried rather than silently losing the lead.
export async function convertLeadToDeal(
  businessId: string,
  lead: {
    id: string;
    contact_id?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
    company?: string | null;
  },
  dealInput: { title: string; value: number; currency?: CreateDealInput["currency"] }
): Promise<APIResponse<Deal>> {
  try {
    const supabase = createClient();

    let contactId = lead.contact_id || null;

    if (!contactId) {
      const contactResult = await createContact(businessId, {
        business_id: businessId,
        first_name: lead.first_name || undefined,
        last_name: lead.last_name || undefined,
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        company_name: lead.company || undefined,
      });

      if (!contactResult.success || !contactResult.data) {
        return {
          success: false,
          error: contactResult.error || { code: "CREATE_CONTACT_ERROR", message: "Failed to create a contact for this lead" },
          timestamp: new Date().toISOString(),
        };
      }

      contactId = contactResult.data.id;
    }

    const dealResult = await createDeal(businessId, {
      business_id: businessId,
      contact_id: contactId,
      title: dealInput.title,
      value: dealInput.value,
      currency: dealInput.currency,
    });

    if (!dealResult.success || !dealResult.data) {
      return dealResult;
    }

    const { error: leadUpdateError } = await (supabase as any)
      .from("leads")
      .update({ status: "converted", contact_id: contactId, updated_at: new Date().toISOString() })
      .eq("id", lead.id)
      .eq("business_id", businessId);

    if (leadUpdateError) {
      return {
        success: false,
        error: {
          code: "CONVERT_LEAD_PARTIAL",
          message: `Deal created, but failed to mark the lead converted: ${leadUpdateError.message}`,
        },
        timestamp: new Date().toISOString(),
      };
    }

    return dealResult;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to convert lead to deal";
    return {
      success: false,
      error: { code: "CONVERT_LEAD_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function getDeal(
  businessId: string,
  dealId: string
): Promise<APIResponse<Deal>> {
  try {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("deals")
      .select("*")
      .eq("id", dealId)
      .eq("business_id", businessId)
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch deal";
    return {
      success: false,
      error: { code: "GET_DEAL_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listDeals(
  businessId: string,
  options?: {
    page?: number;
    pageSize?: number;
    status?: string;
    stage?: string;
  }
): Promise<APIResponse<PaginatedResponse<Deal>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = supabase
      .from("deals")
      .select("*", { count: "exact" })
      .eq("business_id", businessId);

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    if (options?.stage) {
      query = query.eq("stage", options.stage);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: data,
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list deals";
    return {
      success: false,
      error: { code: "LIST_DEALS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateDeal(
  businessId: string,
  dealId: string,
  updates: Partial<Deal>
): Promise<APIResponse<Deal>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    // If the caller is moving the deal to a different stage, re-derive the
    // display `stage` name from the real stage_id so the two never drift —
    // never trust caller-supplied `stage` text on its own.
    let stageSync: { stage_id: string; stage: string } | null = null;
    if (updates.stage_id) {
      const { data: stage } = await supabase
        .from("pipeline_stages")
        .select("id, name")
        .eq("id", updates.stage_id)
        .maybeSingle();
      if (stage) stageSync = { stage_id: (stage as any).id, stage: (stage as any).name };
    }

    const { data, error } = await (supabase as any)
      .from("deals")
      .update({
        ...updates,
        ...(stageSync || {}),
        updated_by: user?.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", dealId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deal update failed";
    return {
      success: false,
      error: { code: "UPDATE_DEAL_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteDeal(
  businessId: string,
  dealId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("deals")
      .delete()
      .eq("id", dealId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deal deletion failed";
    return {
      success: false,
      error: { code: "DELETE_DEAL_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// ================================
// INTERACTIONS
// ================================

export async function listInteractions(
  businessId: string,
  target: { contactId?: string; dealId?: string }
): Promise<APIResponse<Interaction[]>> {
  try {
    const supabase = createClient();

    let query = (supabase as any)
      .from("interactions")
      .select("*")
      .eq("business_id", businessId);

    if (target.contactId) {
      query = query.eq("contact_id", target.contactId);
    }
    if (target.dealId) {
      query = query.eq("deal_id", target.dealId);
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: (data as Interaction[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list interactions";
    return {
      success: false,
      error: { code: "LIST_INTERACTIONS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createInteraction(
  businessId: string,
  contactId: string,
  data: Partial<Interaction>
): Promise<APIResponse<Interaction>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    const { data: interaction, error } = await (supabase as any)
      .from("interactions")
      .insert({
        ...data,
        business_id: businessId,
        contact_id: contactId,
        created_by: user?.id,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: interaction,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Interaction creation failed";
    return {
      success: false,
      error: { code: "CREATE_INTERACTION_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateInteraction(
  businessId: string,
  interactionId: string,
  updates: Partial<Interaction>
): Promise<APIResponse<Interaction>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("interactions")
      .update(updates)
      .eq("id", interactionId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Interaction update failed";
    return {
      success: false,
      error: { code: "UPDATE_INTERACTION_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteInteraction(businessId: string, interactionId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("interactions")
      .delete()
      .eq("id", interactionId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete interaction";
    return {
      success: false,
      error: { code: "DELETE_INTERACTION_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// ================================
// SUPPORT TICKETS
// ================================

export async function createSupportTicket(
  businessId: string,
  input: CreateSupportTicketInput
): Promise<APIResponse<any>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    if (!user) {
      return {
        success: false,
        error: { code: "UNAUTHORIZED", message: "User not authenticated" },
        timestamp: new Date().toISOString(),
      };
    }

    // Canonical support_tickets columns: subject, description, priority,
    // status (no ticket_number column)
    const { data, error } = await (supabase as any)
      .from("support_tickets")
      .insert({
        ...input,
        business_id: businessId,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ticket creation failed";
    return {
      success: false,
      error: { code: "CREATE_TICKET_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listSupportTickets(
  businessId: string,
  options?: {
    page?: number;
    pageSize?: number;
    status?: string;
    priority?: string;
  }
): Promise<APIResponse<PaginatedResponse<any>>> {
  try {
    const supabase = createClient();
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = supabase
      .from("support_tickets")
      .select("*", { count: "exact" })
      .eq("business_id", businessId);

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    if (options?.priority) {
      query = query.eq("priority", options.priority);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    return {
      success: true,
      data: {
        items: data,
        total: count || 0,
        page,
        pageSize,
        hasNextPage: (count || 0) > offset + pageSize,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list tickets";
    return {
      success: false,
      error: { code: "LIST_TICKETS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

// ================================
// TAGS
// ================================
// A shared, business-level tag taxonomy, attachable to both contacts and
// deals via the contact_tags/deal_tags join tables. Distinct from the
// informal Contact.tags text[] column.

export async function listTags(businessId: string): Promise<APIResponse<CrmTag[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tags")
      .select("*")
      .eq("business_id", businessId)
      .order("name", { ascending: true });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load tags";
    return { success: false, error: { code: "LIST_TAGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createTag(
  businessId: string,
  input: { name: string; color?: string }
): Promise<APIResponse<CrmTag>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("tags")
      .insert({
        business_id: businessId,
        name: input.name,
        ...(input.color ? { color: input.color } : {}),
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create tag";
    return { success: false, error: { code: "CREATE_TAG_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteTag(businessId: string, tagId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("tags").delete().eq("id", tagId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete tag";
    return { success: false, error: { code: "DELETE_TAG_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listContactTagsForContacts(
  contactIds: string[]
): Promise<APIResponse<Record<string, CrmTag[]>>> {
  try {
    if (contactIds.length === 0) {
      return { success: true, data: {}, timestamp: new Date().toISOString() };
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("contact_tags")
      .select("contact_id, tags(*)")
      .in("contact_id", contactIds);

    if (error) throw error;

    const map: Record<string, CrmTag[]> = {};
    for (const row of (data as any[]) || []) {
      if (!row.tags) continue;
      (map[row.contact_id] ||= []).push(row.tags);
    }

    return { success: true, data: map, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load contact tags";
    return { success: false, error: { code: "LIST_CONTACT_TAGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function setContactTags(contactId: string, tagIds: string[]): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error: deleteError } = await supabase.from("contact_tags").delete().eq("contact_id", contactId);
    if (deleteError) throw deleteError;

    if (tagIds.length > 0) {
      const { error: insertError } = await (supabase as any)
        .from("contact_tags")
        .insert(tagIds.map((tagId) => ({ contact_id: contactId, tag_id: tagId })));
      if (insertError) throw insertError;
    }

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update contact tags";
    return { success: false, error: { code: "SET_CONTACT_TAGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listDealTagsForDeals(dealIds: string[]): Promise<APIResponse<Record<string, CrmTag[]>>> {
  try {
    if (dealIds.length === 0) {
      return { success: true, data: {}, timestamp: new Date().toISOString() };
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("deal_tags")
      .select("deal_id, tags(*)")
      .in("deal_id", dealIds);

    if (error) throw error;

    const map: Record<string, CrmTag[]> = {};
    for (const row of (data as any[]) || []) {
      if (!row.tags) continue;
      (map[row.deal_id] ||= []).push(row.tags);
    }

    return { success: true, data: map, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load deal tags";
    return { success: false, error: { code: "LIST_DEAL_TAGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function setDealTags(dealId: string, tagIds: string[]): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error: deleteError } = await supabase.from("deal_tags").delete().eq("deal_id", dealId);
    if (deleteError) throw deleteError;

    if (tagIds.length > 0) {
      const { error: insertError } = await (supabase as any)
        .from("deal_tags")
        .insert(tagIds.map((tagId) => ({ deal_id: dealId, tag_id: tagId })));
      if (insertError) throw insertError;
    }

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update deal tags";
    return { success: false, error: { code: "SET_DEAL_TAGS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}


