/**
 * OGMJ BRANDS — Marketing Campaigns Service (client)
 *
 * Generic multi-channel campaign planner. Distinct from the channel-specific
 * email_campaigns/ad_campaigns/whatsapp_campaigns tables (which handle actual
 * delivery for their own channel) — this is a lightweight tracker a team can
 * use to plan and status-track a campaign across any channel (type is free text).
 */

import type { APIResponse } from "../types";

export type CampaignStatus = "draft" | "scheduled" | "sent" | "cancelled";

export interface CampaignStats {
  sent: number;
  opened: number;
  bounced: number;
  clicked: number;
  delivered: number;
  unsubscribed: number;
}

export interface Campaign {
  id: string;
  business_id: string;
  owner_id: string;
  name: string;
  type: string;
  status: CampaignStatus;
  subject: string | null;
  content: Record<string, unknown>;
  audience_filter: Record<string, unknown>;
  scheduled_at: string | null;
  sent_at: string | null;
  stats: CampaignStats;
  created_at: string;
  updated_at: string;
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

export async function listCampaigns(businessId: string): Promise<APIResponse<Campaign[]>> {
  try {
    const response = await fetch(`/api/marketing/campaigns?businessId=${encodeURIComponent(businessId)}`);
    return parseResponse(response, "LIST_CAMPAIGNS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load campaigns";
    return { success: false, error: { code: "LIST_CAMPAIGNS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createCampaign(input: {
  businessId: string;
  name: string;
  type?: string;
  subject?: string;
  content?: Record<string, unknown>;
  audienceFilter?: Record<string, unknown>;
}): Promise<APIResponse<Campaign>> {
  try {
    const response = await fetch("/api/marketing/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "CREATE_CAMPAIGN_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create campaign";
    return { success: false, error: { code: "CREATE_CAMPAIGN_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateCampaign(
  id: string,
  updates: {
    name?: string;
    type?: string;
    subject?: string;
    content?: Record<string, unknown>;
    audienceFilter?: Record<string, unknown>;
  }
): Promise<APIResponse<Campaign>> {
  try {
    const response = await fetch(`/api/marketing/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    return parseResponse(response, "UPDATE_CAMPAIGN_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update campaign";
    return { success: false, error: { code: "UPDATE_CAMPAIGN_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteCampaign(id: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/marketing/campaigns/${id}`, { method: "DELETE" });
    return parseResponse(response, "DELETE_CAMPAIGN_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete campaign";
    return { success: false, error: { code: "DELETE_CAMPAIGN_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function scheduleCampaign(id: string, scheduledAt: string): Promise<APIResponse<Campaign>> {
  try {
    const response = await fetch(`/api/marketing/campaigns/${id}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scheduledAt }),
    });
    return parseResponse(response, "SCHEDULE_CAMPAIGN_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to schedule campaign";
    return { success: false, error: { code: "SCHEDULE_CAMPAIGN_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function cancelCampaign(id: string): Promise<APIResponse<Campaign>> {
  try {
    const response = await fetch(`/api/marketing/campaigns/${id}/cancel`, { method: "POST" });
    return parseResponse(response, "CANCEL_CAMPAIGN_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to cancel campaign";
    return { success: false, error: { code: "CANCEL_CAMPAIGN_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
