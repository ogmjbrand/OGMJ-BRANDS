/**
 * OGMJ BRANDS — Billing Add-ons Service (client)
 *
 * `plan_addons` is the catalog of purchasable add-ons (extra seats, AI
 * credits, feature unlocks — `featureKey`/`featureValue` describe what the
 * add-on unlocks) that sits alongside the existing subscription_plans
 * system. `business_addons` is the join table recording which business has
 * which add-on active.
 *
 * Scope note: activating a free add-on (price 0) provisions it directly,
 * the same way the existing /api/subscriptions route provisions a free
 * plan. A priced add-on is rejected with 402 here — wiring a paid add-on
 * into the Paystack/Flutterwave checkout flow (and the payment webhook
 * that activates it) is a larger change to the existing payment routes
 * and is deliberately left for a follow-up, not bundled into this PR.
 */

import type { APIResponse } from "../types";

export interface PlanAddon {
  id: string;
  name: string;
  key: string;
  description: string | null;
  price: number;
  currency: string;
  interval: string;
  featureKey: string;
  featureValue: Record<string, unknown>;
  isActive: boolean;
  sortOrder: number;
}

export type BusinessAddonStatus = "active" | "canceled" | "expired";

export interface BusinessAddon {
  id: string;
  businessId: string;
  addonId: string;
  transactionId: string | null;
  status: BusinessAddonStatus;
  startsAt: string;
  expiresAt: string | null;
  addon: PlanAddon | null;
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

export async function listAddons(): Promise<APIResponse<PlanAddon[]>> {
  try {
    const response = await fetch("/api/billing/addons");
    return parseResponse(response, "LIST_ADDONS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load add-ons";
    return { success: false, error: { code: "LIST_ADDONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listBusinessAddons(businessId: string): Promise<APIResponse<BusinessAddon[]>> {
  try {
    const response = await fetch(`/api/billing/addons/business?businessId=${businessId}`);
    return parseResponse(response, "LIST_BUSINESS_ADDONS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load your add-ons";
    return { success: false, error: { code: "LIST_BUSINESS_ADDONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function activateAddon(businessId: string, addonId: string): Promise<APIResponse<BusinessAddon>> {
  try {
    const response = await fetch(`/api/billing/addons/${addonId}/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId }),
    });
    return parseResponse(response, "ACTIVATE_ADDON_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to activate add-on";
    return { success: false, error: { code: "ACTIVATE_ADDON_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function cancelAddon(businessId: string, addonId: string): Promise<APIResponse<BusinessAddon>> {
  try {
    const response = await fetch(`/api/billing/addons/${addonId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId }),
    });
    return parseResponse(response, "CANCEL_ADDON_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to cancel add-on";
    return { success: false, error: { code: "CANCEL_ADDON_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

// ================================
// PLATFORM-ADMIN CATALOG MANAGEMENT
// ================================

export interface CreateAddonInput {
  name: string;
  key: string;
  description?: string;
  price?: number;
  currency?: string;
  interval?: string;
  featureKey: string;
  featureValue?: Record<string, unknown>;
  sortOrder?: number;
}

export async function listAllAddonsAdmin(): Promise<APIResponse<PlanAddon[]>> {
  try {
    const response = await fetch("/api/admin/addons");
    return parseResponse(response, "LIST_ADMIN_ADDONS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load add-ons";
    return { success: false, error: { code: "LIST_ADMIN_ADDONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createAddon(input: CreateAddonInput): Promise<APIResponse<PlanAddon>> {
  try {
    const response = await fetch("/api/admin/addons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "CREATE_ADDON_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create add-on";
    return { success: false, error: { code: "CREATE_ADDON_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function setAddonActive(addonId: string, isActive: boolean): Promise<APIResponse<PlanAddon>> {
  try {
    const response = await fetch(`/api/admin/addons/${addonId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    return parseResponse(response, "UPDATE_ADDON_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update add-on";
    return { success: false, error: { code: "UPDATE_ADDON_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
