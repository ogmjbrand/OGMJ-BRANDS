import { createServerClient } from '@/lib/supabase/server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

const MAX_TEXT_LENGTH = 500;

function clampText(value: unknown, max = MAX_TEXT_LENGTH): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return value.slice(0, max);
}

function detectDeviceType(userAgent: string | null): string | null {
  if (!userAgent) return null;
  if (/mobile/i.test(userAgent)) return 'mobile';
  if (/tablet|ipad/i.test(userAgent)) return 'tablet';
  return 'desktop';
}

/**
 * Public ingestion endpoint for the website-analytics tracking beacon.
 * No auth: matches the fully public `website_analytics_insert` RLS
 * policy (`with_check: true`) -- the schema's own trust model already
 * lets any caller write any `business_id` here, the same public-token
 * model as e.g. a Google Analytics property ID embedded in a page.
 *
 * `businessId` and `websiteId` are therefore accepted directly from the
 * client body here rather than resolved server-side. That is a
 * deliberate, narrower scope decision: `lib/sites/public-site.ts` has
 * its own explicit security boundary that a public page's data never
 * carries its owning business_id, and this PR does not touch that --
 * wiring this beacon into the built-in `/sites/[websiteId]` public
 * pages (which only have the public-safe `websiteId`, not
 * `businessId`) would mean either loosening that boundary or adding a
 * new SECURITY DEFINER RPC (a DB migration), either of which is a
 * bigger, separate decision left for a follow-up. For now this route
 * is what a business's own embed snippet (configured with its own
 * businessId/websiteId, the same way a GA tracking ID is configured)
 * would call, and what the dashboard-side summary route reads from.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const businessId = clampText(body.businessId, 100);
    const websiteId = clampText(body.websiteId, 100);
    const pageUrl = clampText(body.pageUrl, 2000);

    if (!businessId || !pageUrl) {
      return createErrorResponse('businessId and pageUrl are required', 400);
    }

    const eventValueRaw = body.eventValue;
    const eventValue = typeof eventValueRaw === 'number' && Number.isFinite(eventValueRaw) ? eventValueRaw : null;
    const durationSecRaw = body.durationSec;
    const durationSec = typeof durationSecRaw === 'number' && Number.isFinite(durationSecRaw) ? Math.round(durationSecRaw) : null;

    const supabase = await createServerClient();
    const { error: insertError } = await (supabase as any).from('website_analytics').insert({
      business_id: businessId,
      website_id: websiteId,
      funnel_id: clampText(body.funnelId, 100),
      page_url: pageUrl,
      session_id: clampText(body.sessionId, 100),
      visitor_id: clampText(body.visitorId, 100),
      referrer: clampText(body.referrer, 2000),
      utm_source: clampText(body.utmSource, 200),
      utm_medium: clampText(body.utmMedium, 200),
      utm_campaign: clampText(body.utmCampaign, 200),
      device_type: detectDeviceType(request.headers.get('user-agent')),
      duration_sec: durationSec,
      is_bounce: body.isBounce === true,
      event_type: clampText(body.eventType, 100) || 'pageview',
      event_name: clampText(body.eventName, 200),
      event_value: eventValue,
    });

    if (insertError) {
      throw insertError;
    }

    return createSuccessResponse(null);
  } catch (error) {
    return handleApiError(error);
  }
}
