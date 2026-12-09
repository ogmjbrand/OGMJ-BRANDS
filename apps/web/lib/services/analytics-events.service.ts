/**
 * OGMJ BRANDS — Custom Analytics Events Service
 *
 * `analytics_events` has had RLS since baseline (open INSERT for any
 * writer, business-member read/manage) but zero consuming application
 * code. Distinct from `events` (website-visitor pageview tracking tied
 * to website_id, part of the excluded website-builder scope) and from
 * `/dashboard/analytics` (revenue/pipeline/contact metrics derived from
 * CRM/invoice data) — this is a generic business-level custom event log
 * (e.g. "deal_won", "feature_used", arbitrary metric emission).
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export interface AnalyticsEvent {
  id: string;
  business_id: string;
  event_type: string;
  event_name: string;
  value: number | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

export interface LogAnalyticsEventInput {
  eventType: string;
  eventName: string;
  value?: number;
  metadata?: Record<string, unknown>;
}

export interface ListAnalyticsEventsFilters {
  eventType?: string;
  limit?: number;
}

export interface EventTypeCount {
  eventType: string;
  count: number;
}

export async function logAnalyticsEvent(
  businessId: string,
  input: LogAnalyticsEventInput
): Promise<APIResponse<AnalyticsEvent>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("analytics_events")
      .insert({
        business_id: businessId,
        event_type: input.eventType,
        event_name: input.eventName,
        value: input.value ?? null,
        metadata: input.metadata ?? {},
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data: data as unknown as AnalyticsEvent, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to log analytics event";
    return { success: false, error: { code: "LOG_ANALYTICS_EVENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listAnalyticsEvents(
  businessId: string,
  filters?: ListAnalyticsEventsFilters
): Promise<APIResponse<AnalyticsEvent[]>> {
  try {
    const supabase = createClient();
    let query = supabase.from("analytics_events").select("*").eq("business_id", businessId);

    if (filters?.eventType) query = query.eq("event_type", filters.eventType);

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .limit(filters?.limit ?? 200);

    if (error) throw error;

    return { success: true, data: (data as unknown as AnalyticsEvent[]) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list analytics events";
    return { success: false, error: { code: "LIST_ANALYTICS_EVENTS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteAnalyticsEvent(businessId: string, id: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("analytics_events").delete().eq("id", id).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete analytics event";
    return { success: false, error: { code: "DELETE_ANALYTICS_EVENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export function summarizeEventTypeCounts(events: AnalyticsEvent[]): EventTypeCount[] {
  const counts = new Map<string, number>();
  for (const event of events) {
    counts.set(event.event_type, (counts.get(event.event_type) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([eventType, count]) => ({ eventType, count }))
    .sort((a, b) => b.count - a.count);
}
