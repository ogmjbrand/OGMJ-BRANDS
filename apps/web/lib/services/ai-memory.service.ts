/**
 * OGMJ BRANDS — AI Business Memory Service
 *
 * `ai_memory` existed in the schema with full RLS since baseline (role-gated:
 * any active member can read, admin/editor/manager can write, admin-only can
 * delete) but had zero consuming code. The business-assistant endpoint
 * (app/api/ai/business-assistant/route.ts) is explicitly scoped as a
 * single-turn request/response with no persistent memory of its own, so this
 * table is clearly meant to be that durable layer -- but wiring an LLM to
 * decide what to remember and when to recall it is a separate, harder piece
 * of work. This PR only builds the CRUD surface: a business can view, add,
 * edit, and delete its own memory entries from a dashboard panel. Nothing
 * here yet reads from or writes to these rows automatically.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse } from "../types";

export interface AiMemoryEntry {
  id: string;
  business_id: string;
  category: string;
  key: string;
  value: string;
  summary?: string | null;
  priority: number;
  usage_count: number;
  last_used_at?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
}

export async function listAiMemory(businessId: string): Promise<APIResponse<AiMemoryEntry[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("ai_memory")
      .select("*")
      .eq("business_id", businessId)
      .order("priority", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: (data as any) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load business memory";
    return { success: false, error: { code: "LIST_AI_MEMORY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createAiMemory(
  businessId: string,
  input: { category: string; key: string; value: string; summary?: string; priority?: number; expiresAt?: string }
): Promise<APIResponse<AiMemoryEntry>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();
    if (!user) throw new Error("Not signed in");

    const { data, error } = await (supabase as any)
      .from("ai_memory")
      .insert({
        business_id: businessId,
        category: input.category,
        key: input.key,
        value: input.value,
        summary: input.summary || null,
        priority: input.priority ?? 0,
        expires_at: input.expiresAt || null,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      if ((error as any).code === "23505") {
        throw new Error(`A memory with category "${input.category}" and key "${input.key}" already exists`);
      }
      throw error;
    }

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create memory entry";
    return { success: false, error: { code: "CREATE_AI_MEMORY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateAiMemory(
  businessId: string,
  memoryId: string,
  updates: Partial<{ category: string; key: string; value: string; summary: string; priority: number; expires_at: string | null }>
): Promise<APIResponse<AiMemoryEntry>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("ai_memory")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", memoryId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update memory entry";
    return { success: false, error: { code: "UPDATE_AI_MEMORY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteAiMemory(businessId: string, memoryId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("ai_memory").delete().eq("id", memoryId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete memory entry";
    return { success: false, error: { code: "DELETE_AI_MEMORY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
