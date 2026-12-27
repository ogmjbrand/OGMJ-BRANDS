import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export const dynamic = 'force-dynamic';

async function verifyBusinessMember(supabase: any, userId: string, businessId: string) {
  const { data, error } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  if (error || !data) {
    throw new ApiError('Access denied', 403);
  }

  return data;
}

function periodStartDate(period: string | null): string {
  const now = new Date();
  const start = new Date(now);
  switch (period) {
    case '7d':
      start.setDate(now.getDate() - 7);
      break;
    case '90d':
      start.setDate(now.getDate() - 90);
      break;
    default:
      start.setDate(now.getDate() - 30);
  }
  return start.toISOString();
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    const websiteId = searchParams.get('websiteId');
    const period = searchParams.get('period');

    if (!businessId) {
      return createErrorResponse('Business ID required', 400);
    }

    const supabase = await createServerClient();
    await verifyBusinessMember(supabase, user.id, businessId);

    let query = supabase
      .from('website_analytics')
      .select('page_url, visitor_id, is_bounce, event_type')
      .eq('business_id', businessId)
      .gte('created_at', periodStartDate(period));

    if (websiteId) {
      query = query.eq('website_id', websiteId);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    const rows = data || [];
    const totalPageviews = rows.filter((r: any) => r.event_type === 'pageview').length;

    const visitorSet = new Set<string>();
    const pageCounts: Record<string, number> = {};
    const eventCounts: Record<string, number> = {};
    let bounceCount = 0;
    let bounceEligible = 0;

    for (const row of rows as any[]) {
      if (row.visitor_id) visitorSet.add(row.visitor_id);
      if (row.event_type === 'pageview') {
        pageCounts[row.page_url] = (pageCounts[row.page_url] || 0) + 1;
        bounceEligible += 1;
        if (row.is_bounce) bounceCount += 1;
      }
      eventCounts[row.event_type] = (eventCounts[row.event_type] || 0) + 1;
    }

    const topPages = Object.entries(pageCounts)
      .map(([pageUrl, views]) => ({ pageUrl, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    const eventCountsList = Object.entries(eventCounts).map(([eventType, count]) => ({ eventType, count }));

    return createSuccessResponse({
      totalPageviews,
      uniqueVisitors: visitorSet.size,
      bounceRate: bounceEligible > 0 ? Math.round((bounceCount / bounceEligible) * 100) : 0,
      topPages,
      eventCounts: eventCountsList,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
