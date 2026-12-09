/**
 * OGMJ BRANDS — AI Content Library Service
 *
 * `ai_content` has had full write-capable RLS (business-member ALL) plus
 * a purpose-built partial index on is_saved since baseline, but zero
 * consuming application code. Empire AI (/dashboard/ai) already lets a
 * user chat with a set of agents, but nothing a user generates there can
 * be saved, re-found, rated or published — this is that missing
 * persistence layer.
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export interface AIContentItem {
  id: string;
  business_id: string;
  user_id: string | null;
  tool: string;
  category: string;
  title: string | null;
  prompt: string;
  output: string;
  model: string | null;
  tokens_used: number;
  is_saved: boolean;
  is_published: boolean;
  rating: number | null;
  tags: string[];
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SaveAIContentInput {
  tool: string;
  category?: string;
  title?: string;
  prompt: string;
  output: string;
  model?: string;
  tokensUsed?: number;
  tags?: string[];
}

export interface ListAIContentFilters {
  tool?: string;
  category?: string;
  savedOnly?: boolean;
  tag?: string;
}

export interface UpdateAIContentInput {
  title?: string;
  category?: string;
  rating?: number | null;
  tags?: string[];
  is_published?: boolean;
}

export async function saveAIContent(
  businessId: string,
  userId: string,
  input: SaveAIContentInput
): Promise<APIResponse<AIContentItem>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("ai_content")
      .insert({
        business_id: businessId,
        user_id: userId,
        tool: input.tool,
        category: input.category ?? "general",
        title: input.title ?? null,
        prompt: input.prompt,
        output: input.output,
        model: input.model,
        tokens_used: input.tokensUsed ?? 0,
        is_saved: true,
        tags: input.tags ?? [],
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as AIContentItem,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save content";
    return {
      success: false,
      error: { code: "SAVE_AI_CONTENT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listAIContent(
  businessId: string,
  filters: ListAIContentFilters = {}
): Promise<APIResponse<AIContentItem[]>> {
  try {
    const supabase = createClient();
    let query = supabase.from("ai_content").select("*").eq("business_id", businessId);

    if (filters.tool) query = query.eq("tool", filters.tool);
    if (filters.category) query = query.eq("category", filters.category);
    if (filters.savedOnly) query = query.eq("is_saved", true);
    if (filters.tag) query = query.contains("tags", [filters.tag]);

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as AIContentItem[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list content";
    return {
      success: false,
      error: { code: "LIST_AI_CONTENT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateAIContent(
  businessId: string,
  id: string,
  updates: UpdateAIContentInput
): Promise<APIResponse<AIContentItem>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("ai_content")
      .update(updates)
      .eq("id", id)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as AIContentItem,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update content";
    return {
      success: false,
      error: { code: "UPDATE_AI_CONTENT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteAIContent(businessId: string, id: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase.from("ai_content").delete().eq("id", id).eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete content";
    return {
      success: false,
      error: { code: "DELETE_AI_CONTENT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
