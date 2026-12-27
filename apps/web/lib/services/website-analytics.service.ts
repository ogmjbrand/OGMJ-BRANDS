/**
 * OGMJ BRANDS — Website Analytics Service
 *
 * `website_analytics` is per-pageview/event visitor analytics for the
 * website builder, with a fully public INSERT policy (`with_check: true`)
 * meant for a client-side tracking beacon fired from a published site's
 * public pages — and a business-scoped SELECT policy for a dashboard.
 *
 * Scope note: `businessId` is required here, matching the fully public
 * `website_analytics_insert` RLS policy (`with_check: true`) -- the same
 * public-token trust model as a Google Analytics property ID. See the
 * longer note in `app/api/track/route.ts` for why this does NOT wire
 * into the built-in `/sites/[websiteId]` public pages yet: those only
 * carry the public-safe `websiteId`, deliberately never `businessId`
 * (see `lib/sites/public-site.ts`), and bridging that is a separate,
 * bigger decision left for a follow-up. This is meant for a business's
 * own embed snippet, configured with its own businessId/websiteId.
 */

import type { APIResponse } from "../types";

export interface TrackPageviewInput {
  businessId: string;
  websiteId?: string;
  pageUrl: string;
  sessionId?: string;
  visitorId?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

export interface TrackEventInput extends TrackPageviewInput {
  eventType?: string;
  eventName?: string;
  eventValue?: number;
  durationSec?: number;
  isBounce?: boolean;
}

// Fire-and-forget: a tracking beacon must never surface an error to a
// site visitor or block page rendering, so failures are swallowed here
// rather than returned as an APIResponse like the rest of this codebase's
// services.
export async function trackEvent(input: TrackEventInput): Promise<void> {
  try {
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      keepalive: true,
    });
  } catch {
    // Intentionally ignored -- see the comment above.
  }
}

export interface WebsiteAnalyticsSummary {
  totalPageviews: number;
  uniqueVisitors: number;
  bounceRate: number;
  topPages: Array<{ pageUrl: string; views: number }>;
  eventCounts: Array<{ eventType: string; count: number }>;
}

async function parseResponse<T>(response: Response, fallbackCode: string): Promise<APIResponse<T>> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      error: { code: fallbackCode, message: body?.error || "Request failed" },
      timestamp: new Date().toISOString(),
    };
  }
  return { success: true, data: body.data, timestamp: new Date().toISOString() };
}

export async function getWebsiteAnalyticsSummary(
  businessId: string,
  options?: { websiteId?: string; period?: '7d' | '30d' | '90d' }
): Promise<APIResponse<WebsiteAnalyticsSummary>> {
  try {
    const params = new URLSearchParams({ businessId });
    if (options?.websiteId) params.set('websiteId', options.websiteId);
    if (options?.period) params.set('period', options.period);
    const response = await fetch(`/api/builder/analytics?${params.toString()}`);
    return parseResponse(response, "GET_WEBSITE_ANALYTICS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load website analytics";
    return { success: false, error: { code: "GET_WEBSITE_ANALYTICS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
