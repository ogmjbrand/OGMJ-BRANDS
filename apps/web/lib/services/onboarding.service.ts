/**
 * OGMJ BRANDS — Onboarding Progress Service (client)
 *
 * `onboarding_progress` gets a row for every business automatically, via
 * the `on_business_created` DB trigger (handle_new_business()). This just
 * reads/updates that row -- it never needs to create one.
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";

export interface OnboardingStep {
  key: string;
  title: string;
  description: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  { key: "business_profile", title: "Complete your business profile", description: "Add your logo, industry and contact details in Settings." },
  { key: "first_contact", title: "Add your first contact", description: "Start your CRM by adding a lead or customer." },
  { key: "first_product", title: "Add a product or service", description: "List something you sell so you can start invoicing or taking orders." },
  { key: "invite_team", title: "Invite a team member", description: "Bring in a teammate from the Team settings page." },
  { key: "explore_pipeline", title: "Check out your sales pipeline", description: "We've set up a default pipeline with stages — customize it to fit how you sell." },
];

export interface OnboardingProgress {
  id: string;
  business_id: string;
  current_step: number;
  completed_steps: string[];
  skipped_steps: string[];
  is_complete: boolean;
  completed_at: string | null;
  metadata: Record<string, any>;
}

function nextStepNumber(completed: string[], skipped: string[]): number {
  const done = new Set([...completed, ...skipped]);
  const index = ONBOARDING_STEPS.findIndex((s) => !done.has(s.key));
  return index === -1 ? ONBOARDING_STEPS.length + 1 : index + 1;
}

export async function getOnboardingProgress(businessId: string): Promise<APIResponse<OnboardingProgress | null>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("onboarding_progress")
      .select("*")
      .eq("business_id", businessId)
      .maybeSingle();

    if (error) throw error;
    return { success: true, data: (data as OnboardingProgress) || null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load onboarding progress";
    return { success: false, error: { code: "GET_ONBOARDING_PROGRESS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

async function setStepState(
  businessId: string,
  stepKey: string,
  mode: "complete" | "skip" | "undo"
): Promise<APIResponse<OnboardingProgress>> {
  try {
    const supabase = createClient();
    const { data: existing, error: fetchError } = await supabase
      .from("onboarding_progress")
      .select("*")
      .eq("business_id", businessId)
      .maybeSingle();
    if (fetchError) throw fetchError;

    const completed = new Set<string>((existing?.completed_steps as string[]) || []);
    const skipped = new Set<string>((existing?.skipped_steps as string[]) || []);

    completed.delete(stepKey);
    skipped.delete(stepKey);
    if (mode === "complete") completed.add(stepKey);
    if (mode === "skip") skipped.add(stepKey);

    const completedArr = Array.from(completed);
    const skippedArr = Array.from(skipped);
    const isComplete = completedArr.length + skippedArr.length >= ONBOARDING_STEPS.length;

    const { data, error } = await supabase
      .from("onboarding_progress")
      .update({
        completed_steps: completedArr,
        skipped_steps: skippedArr,
        current_step: nextStepNumber(completedArr, skippedArr),
        is_complete: isComplete,
        completed_at: isComplete ? new Date().toISOString() : null,
      })
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as OnboardingProgress, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update onboarding progress";
    return { success: false, error: { code: "UPDATE_ONBOARDING_PROGRESS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export function completeOnboardingStep(businessId: string, stepKey: string) {
  return setStepState(businessId, stepKey, "complete");
}

export function skipOnboardingStep(businessId: string, stepKey: string) {
  return setStepState(businessId, stepKey, "skip");
}

export function undoOnboardingStep(businessId: string, stepKey: string) {
  return setStepState(businessId, stepKey, "undo");
}

export async function dismissOnboarding(businessId: string): Promise<APIResponse<OnboardingProgress>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("onboarding_progress")
      .update({ is_complete: true, completed_at: new Date().toISOString() })
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, data: data as OnboardingProgress, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to dismiss onboarding";
    return { success: false, error: { code: "DISMISS_ONBOARDING_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
