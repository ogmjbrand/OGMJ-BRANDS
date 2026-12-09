/**
 * OGMJ BRANDS — A/B Testing Service
 *
 * `ab_tests` has had RLS since baseline (business-member read/write,
 * owner/admin-only delete) but zero consuming application code. Tests
 * target a generic entity_type/entity_id pair; this PR scopes the UI to
 * email_subject and campaign tests to stay clear of the excluded
 * website-builder scope (funnel_step/landing_page entity types exist
 * in the CHECK constraint but are intentionally not surfaced here).
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export type ABTestEntityType = "funnel_step" | "email" | "campaign" | "landing_page" | "email_subject";
export type ABTestStatus = "draft" | "running" | "completed" | "stopped";

export interface ABTestVariant {
  name: string;
  value: string;
}

export interface ABTest {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  entity_type: ABTestEntityType;
  entity_id: string;
  status: ABTestStatus;
  variants: ABTestVariant[];
  winner_variant: string | null;
  confidence: number | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateABTestInput {
  name: string;
  description?: string;
  entity_type: ABTestEntityType;
  entity_id: string;
  variants: ABTestVariant[];
}

export async function listABTests(businessId: string): Promise<APIResponse<ABTest[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("ab_tests")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as ABTest[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list A/B tests";
    return {
      success: false,
      error: { code: "LIST_AB_TESTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createABTest(businessId: string, input: CreateABTestInput): Promise<APIResponse<ABTest>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("ab_tests")
      .insert({
        ...input,
        business_id: businessId,
        status: "draft",
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ABTest,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "A/B test creation failed";
    return {
      success: false,
      error: { code: "CREATE_AB_TEST_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function startABTest(businessId: string, testId: string): Promise<APIResponse<ABTest>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("ab_tests")
      .update({
        status: "running",
        started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", testId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ABTest,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to start A/B test";
    return {
      success: false,
      error: { code: "START_AB_TEST_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function stopABTest(
  businessId: string,
  testId: string,
  outcome: { winner_variant?: string; confidence?: number }
): Promise<APIResponse<ABTest>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("ab_tests")
      .update({
        status: outcome.winner_variant ? "completed" : "stopped",
        winner_variant: outcome.winner_variant ?? null,
        confidence: outcome.confidence ?? null,
        ended_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", testId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ABTest,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to stop A/B test";
    return {
      success: false,
      error: { code: "STOP_AB_TEST_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteABTest(businessId: string, testId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase.from("ab_tests").delete().eq("id", testId).eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete A/B test";
    return {
      success: false,
      error: { code: "DELETE_AB_TEST_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
