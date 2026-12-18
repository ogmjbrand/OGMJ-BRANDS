/**
 * OGMJ BRANDS — AI usage logging (server-only)
 *
 * Records a completed AI model call to the ai_logs table: feature,
 * token counts, model, and who ran it. ai_logs has a DB trigger
 * (tr_track_ai_usage) that rolls prompt_tokens + response_tokens into
 * usage_quotas per business per month, so this is the write side of
 * that existing rollup — nothing else currently inserts into ai_logs.
 *
 * Called after a successful model response, alongside the existing
 * enforceAIUsageLimit() call-count metering in usage-limits.ts. Never
 * throws: a logging failure must not fail the AI request that already
 * succeeded.
 */

import { createServerClient } from '@/lib/supabase/server';

export interface LogAIUsageOptions {
  businessId: string;
  userId?: string | null;
  /** Matches the feature string passed to enforceAIUsageLimit, e.g. "ai:generate:ads". */
  feature: string;
  promptTokens?: number;
  responseTokens?: number;
  model?: string;
  /** A short, non-sensitive label for what was produced, not the full generated content. */
  result?: string;
  metadata?: Record<string, unknown>;
}

export async function logAIUsage(options: LogAIUsageOptions): Promise<void> {
  try {
    const supabase = await createServerClient();
    const { error } = await (supabase as any).from('ai_logs').insert({
      business_id: options.businessId,
      user_id: options.userId ?? null,
      feature: options.feature,
      prompt_tokens: options.promptTokens ?? 0,
      response_tokens: options.responseTokens ?? 0,
      model: options.model,
      result: options.result ?? null,
      metadata: options.metadata ?? {},
    });
    if (error) {
      console.error('[AI usage log] insert failed:', error.message);
    }
  } catch (err) {
    console.error('[AI usage log] unexpected error:', err instanceof Error ? err.message : err);
  }
}
