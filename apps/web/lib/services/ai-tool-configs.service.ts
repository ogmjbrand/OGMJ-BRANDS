/**
 * OGMJ BRANDS — AI Tool Configs Service
 *
 * `ai_tool_configs` has had RLS since baseline (business-member read/write
 * via a single ALL policy) but zero consuming application code. It lets a
 * business enable/disable one of the Empire AI chat agents and attach
 * custom instructions, keyed by (business_id, tool_key).
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

/** Mirrors the agent ids in app/dashboard/ai/page.tsx and lib/ai/anthropic.ts's AGENT_PERSONAS. */
export const AI_TOOL_KEYS = ["ceo", "strategist", "marketing", "content", "compliance"] as const;
export type AIToolKey = (typeof AI_TOOL_KEYS)[number];

export interface AIToolConfig {
  id: string;
  business_id: string;
  tool_key: string;
  config: { custom_instructions?: string } & Record<string, unknown>;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface UpsertAIToolConfigInput {
  isEnabled?: boolean;
  config?: Record<string, unknown>;
}

export async function listAIToolConfigs(businessId: string): Promise<APIResponse<AIToolConfig[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("ai_tool_configs")
      .select("*")
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as AIToolConfig[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list AI tool configs";
    return {
      success: false,
      error: { code: "LIST_AI_TOOL_CONFIGS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function upsertAIToolConfig(
  businessId: string,
  toolKey: string,
  input: UpsertAIToolConfigInput
): Promise<APIResponse<AIToolConfig>> {
  try {
    const supabase = createClient();
    const patch: Record<string, unknown> = { business_id: businessId, tool_key: toolKey };
    if (input.isEnabled !== undefined) patch.is_enabled = input.isEnabled;
    if (input.config !== undefined) patch.config = input.config;

    const { data, error } = await supabase
      .from("ai_tool_configs")
      .upsert(patch, { onConflict: "business_id,tool_key" })
      .select("*")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as AIToolConfig,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update AI tool config";
    return {
      success: false,
      error: { code: "UPSERT_AI_TOOL_CONFIG_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteAIToolConfig(businessId: string, toolKey: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("ai_tool_configs")
      .delete()
      .eq("business_id", businessId)
      .eq("tool_key", toolKey);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to reset AI tool config";
    return {
      success: false,
      error: { code: "DELETE_AI_TOOL_CONFIG_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
