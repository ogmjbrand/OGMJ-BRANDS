/**
 * OGMJ BRANDS — Sales Funnels Service
 *
 * `funnels`, `funnel_steps`, and `funnel_submissions` have had RLS since
 * baseline (business-member CRUD on the first two; business-member SELECT
 * plus an open public INSERT on submissions, meant to receive anonymous
 * form submits from a published funnel step) but zero consuming
 * application code.
 *
 * SCOPE: this covers the business-side management surface only — creating
 * funnels, ordering/editing their steps, and reviewing captured
 * submissions. Deliberately NOT built here: a public funnel-step renderer.
 * `funnel_steps` has no public SELECT policy (only business-member ALL),
 * so a visitor can't read step content to render a public page without
 * either a new RLS policy (a DB migration, out of scope for this PR) or a
 * reviewed service-role read — the same deferred-scope decision this sweep
 * already made for public form submission in the lead-capture-forms PR.
 * A DB trigger (`tr_funnel_to_contact`) already converts a submission into
 * a CRM contact, so once a public capture path exists in a follow-up PR,
 * leads will flow into the CRM automatically with no further wiring.
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export type FunnelType = "lead_gen" | "sales" | "webinar" | "survey" | string;
export type FunnelStatus = "draft" | "published" | "archived" | string;
export type FunnelStepType = "optin" | "sales" | "upsell" | "downsell" | "thank_you" | string;

export interface FunnelStats {
  leads: number;
  visitors: number;
  conversions: number;
}

export interface Funnel {
  id: string;
  business_id: string;
  owner_id: string;
  name: string;
  description: string | null;
  type: FunnelType;
  status: FunnelStatus;
  slug: string | null;
  thumbnail_url: string | null;
  settings: Record<string, unknown>;
  stats: FunnelStats;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FunnelStepStats {
  views: number;
  conversions: number;
  submissions: number;
}

export interface FunnelStep {
  id: string;
  funnel_id: string;
  business_id: string;
  name: string;
  type: FunnelStepType;
  position: number;
  slug: string;
  content: Record<string, unknown>;
  seo: Record<string, unknown>;
  settings: Record<string, unknown>;
  stats: FunnelStepStats;
  created_at: string;
  updated_at: string;
}

export interface FunnelSubmission {
  id: string;
  business_id: string;
  funnel_id: string;
  step_id: string | null;
  contact_id: string | null;
  email: string | null;
  phone: string | null;
  full_name: string | null;
  form_data: Record<string, unknown>;
  source: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  is_converted: boolean | null;
  converted_at: string | null;
  created_at: string;
}

export interface CreateFunnelInput {
  name: string;
  description?: string;
  type?: FunnelType;
  slug?: string;
}

export interface CreateFunnelStepInput {
  name: string;
  type?: FunnelStepType;
  slug: string;
  content?: Record<string, unknown>;
}

function errorResponse(code: string, error: unknown, fallback: string): APIResponse<never> {
  const message = error instanceof Error ? error.message : fallback;
  return { success: false, error: { code, message }, timestamp: new Date().toISOString() };
}

export async function listFunnels(businessId: string): Promise<APIResponse<Funnel[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("funnels")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: (data as unknown as Funnel[]) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("LIST_FUNNELS_ERROR", error, "Failed to list funnels");
  }
}

export async function createFunnel(
  businessId: string,
  ownerId: string,
  input: CreateFunnelInput
): Promise<APIResponse<Funnel>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("funnels")
      .insert({
        business_id: businessId,
        owner_id: ownerId,
        name: input.name,
        description: input.description ?? null,
        type: input.type ?? "lead_gen",
        slug: input.slug ?? null,
        status: "draft",
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as unknown as Funnel, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("CREATE_FUNNEL_ERROR", error, "Failed to create funnel");
  }
}

export async function updateFunnelStatus(
  businessId: string,
  funnelId: string,
  status: FunnelStatus
): Promise<APIResponse<Funnel>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("funnels")
      .update({
        status,
        published_at: status === "published" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", funnelId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as unknown as Funnel, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("UPDATE_FUNNEL_STATUS_ERROR", error, "Failed to update funnel status");
  }
}

export async function deleteFunnel(businessId: string, funnelId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("funnels").delete().eq("id", funnelId).eq("business_id", businessId);
    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("DELETE_FUNNEL_ERROR", error, "Failed to delete funnel");
  }
}

export async function listFunnelSteps(businessId: string, funnelId: string): Promise<APIResponse<FunnelStep[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("funnel_steps")
      .select("*")
      .eq("funnel_id", funnelId)
      .eq("business_id", businessId)
      .order("position", { ascending: true });

    if (error) throw error;
    return { success: true, data: (data as unknown as FunnelStep[]) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("LIST_FUNNEL_STEPS_ERROR", error, "Failed to list funnel steps");
  }
}

export async function createFunnelStep(
  businessId: string,
  funnelId: string,
  input: CreateFunnelStepInput,
  position: number
): Promise<APIResponse<FunnelStep>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("funnel_steps")
      .insert({
        funnel_id: funnelId,
        business_id: businessId,
        name: input.name,
        type: input.type ?? "optin",
        slug: input.slug,
        content: input.content ?? {},
        position,
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as unknown as FunnelStep, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("CREATE_FUNNEL_STEP_ERROR", error, "Failed to create funnel step");
  }
}

export async function updateFunnelStep(
  businessId: string,
  stepId: string,
  updates: Partial<Pick<FunnelStep, "name" | "type" | "slug" | "content" | "position">>
): Promise<APIResponse<FunnelStep>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("funnel_steps")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", stepId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as unknown as FunnelStep, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("UPDATE_FUNNEL_STEP_ERROR", error, "Failed to update funnel step");
  }
}

export async function deleteFunnelStep(businessId: string, stepId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("funnel_steps").delete().eq("id", stepId).eq("business_id", businessId);
    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("DELETE_FUNNEL_STEP_ERROR", error, "Failed to delete funnel step");
  }
}

/** Reassigns sequential positions (0, 1, 2, ...) after a reorder. */
export async function reorderFunnelSteps(
  businessId: string,
  orderedStepIds: string[]
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    for (let i = 0; i < orderedStepIds.length; i++) {
      const { error } = await (supabase as any)
        .from("funnel_steps")
        .update({ position: i, updated_at: new Date().toISOString() })
        .eq("id", orderedStepIds[i])
        .eq("business_id", businessId);
      if (error) throw error;
    }
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("REORDER_FUNNEL_STEPS_ERROR", error, "Failed to reorder funnel steps");
  }
}

export async function listFunnelSubmissions(
  businessId: string,
  funnelId: string
): Promise<APIResponse<FunnelSubmission[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("funnel_submissions")
      .select("*")
      .eq("funnel_id", funnelId)
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: (data as unknown as FunnelSubmission[]) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    return errorResponse("LIST_FUNNEL_SUBMISSIONS_ERROR", error, "Failed to list funnel submissions");
  }
}
