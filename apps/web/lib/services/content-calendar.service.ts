/**
 * OGMJ BRANDS — Content Calendar Service
 *
 * `content_calendar` has full business-member RLS and a clean `status`
 * CHECK constraint since baseline, but had zero consuming application code.
 * `post_id`/`campaign_id` are both nullable — an entry can stand alone as a
 * planned post without linking to `social_posts` or `campaigns`.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse } from "../types";

export type ContentCalendarStatus = "planned" | "scheduled" | "published" | "cancelled" | "failed";

export interface ContentCalendarEntry {
  id: string;
  business_id: string;
  post_id: string | null;
  campaign_id: string | null;
  title: string;
  content: string | null;
  platform: string | null;
  post_type: string;
  scheduled_at: string;
  status: ContentCalendarStatus;
  color: string;
  created_by: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  campaigns?: { id: string; name: string } | null;
}

export interface CreateContentCalendarEntryInput {
  title: string;
  content?: string;
  platform?: string;
  post_type?: string;
  scheduled_at: string;
  campaign_id?: string | null;
  color?: string;
}

export async function listContentCalendarEntries(
  businessId: string,
  options?: { from?: string; to?: string }
): Promise<APIResponse<ContentCalendarEntry[]>> {
  try {
    const supabase = createClient();

    let query = supabase
      .from("content_calendar")
      .select("*, campaigns(id, name)")
      .eq("business_id", businessId);

    if (options?.from) {
      query = query.gte("scheduled_at", options.from);
    }
    if (options?.to) {
      query = query.lte("scheduled_at", options.to);
    }

    const { data, error } = await query.order("scheduled_at", { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as ContentCalendarEntry[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list calendar entries";
    return {
      success: false,
      error: { code: "LIST_CALENDAR_ENTRIES_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createContentCalendarEntry(
  businessId: string,
  input: CreateContentCalendarEntryInput
): Promise<APIResponse<ContentCalendarEntry>> {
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

    const { data, error } = await (supabase as any)
      .from("content_calendar")
      .insert({
        ...input,
        campaign_id: input.campaign_id || null,
        business_id: businessId,
        created_by: user.id,
      })
      .select("*, campaigns(id, name)")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ContentCalendarEntry,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create calendar entry";
    return {
      success: false,
      error: { code: "CREATE_CALENDAR_ENTRY_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateContentCalendarEntry(
  businessId: string,
  entryId: string,
  updates: Partial<CreateContentCalendarEntryInput> & { status?: ContentCalendarStatus }
): Promise<APIResponse<ContentCalendarEntry>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("content_calendar")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", entryId)
      .eq("business_id", businessId)
      .select("*, campaigns(id, name)")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ContentCalendarEntry,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update calendar entry";
    return {
      success: false,
      error: { code: "UPDATE_CALENDAR_ENTRY_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteContentCalendarEntry(
  businessId: string,
  entryId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("content_calendar")
      .delete()
      .eq("id", entryId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete calendar entry";
    return {
      success: false,
      error: { code: "DELETE_CALENDAR_ENTRY_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listCampaignsForPicker(
  businessId: string
): Promise<APIResponse<{ id: string; name: string }[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("campaigns")
      .select("id, name")
      .eq("business_id", businessId)
      .order("name", { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as { id: string; name: string }[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list campaigns";
    return {
      success: false,
      error: { code: "LIST_CAMPAIGNS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
