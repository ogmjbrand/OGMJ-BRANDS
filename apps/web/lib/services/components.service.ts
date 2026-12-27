/**
 * OGMJ BRANDS — Component Library Service (client)
 *
 * `components` is a business-scoped (and optionally public) library of
 * reusable website-builder building blocks: a saved snippet (hero,
 * pricing table, etc.) with its own props/styles/code that can be reused
 * across pages and sites, distinct from the ad-hoc `document.components`
 * map used for in-page component instancing in the page editor.
 *
 * Scope note: inserting a saved component into a live page document is a
 * page-editor integration left for a follow-up. This PR covers the
 * library itself — save, browse, edit, delete, and mark "used" (which
 * bumps `usage_count`, the signal the rest of that integration would key
 * off of).
 */

import type { APIResponse } from "../types";

export type ComponentVisibility = "private" | "public";
export type ComponentStatus = "draft" | "published";

export interface SavedComponent {
  id: string;
  businessId: string;
  name: string;
  type: string;
  category: string | null;
  props: Record<string, unknown>;
  styles: Record<string, unknown>;
  code: string | null;
  thumbnailUrl: string | null;
  previewUrl: string | null;
  status: ComponentStatus;
  visibility: ComponentVisibility;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateComponentInput {
  businessId: string;
  name: string;
  type: string;
  category?: string;
  props?: Record<string, unknown>;
  styles?: Record<string, unknown>;
  code?: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  visibility?: ComponentVisibility;
}

export interface UpdateComponentInput {
  name?: string;
  category?: string;
  props?: Record<string, unknown>;
  styles?: Record<string, unknown>;
  code?: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  status?: ComponentStatus;
  visibility?: ComponentVisibility;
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

export async function listComponents(businessId: string): Promise<APIResponse<SavedComponent[]>> {
  try {
    const response = await fetch(`/api/builder/components?businessId=${businessId}`);
    return parseResponse(response, "LIST_COMPONENTS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load component library";
    return { success: false, error: { code: "LIST_COMPONENTS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createComponent(input: CreateComponentInput): Promise<APIResponse<SavedComponent>> {
  try {
    const response = await fetch("/api/builder/components", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "CREATE_COMPONENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save component";
    return { success: false, error: { code: "CREATE_COMPONENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateComponent(
  componentId: string,
  input: UpdateComponentInput
): Promise<APIResponse<SavedComponent>> {
  try {
    const response = await fetch(`/api/builder/components/${componentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "UPDATE_COMPONENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update component";
    return { success: false, error: { code: "UPDATE_COMPONENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteComponent(componentId: string): Promise<APIResponse<null>> {
  try {
    const response = await fetch(`/api/builder/components/${componentId}`, { method: "DELETE" });
    return parseResponse(response, "DELETE_COMPONENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete component";
    return { success: false, error: { code: "DELETE_COMPONENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function markComponentUsed(componentId: string): Promise<APIResponse<SavedComponent>> {
  try {
    const response = await fetch(`/api/builder/components/${componentId}/use`, { method: "POST" });
    return parseResponse(response, "USE_COMPONENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to record component usage";
    return { success: false, error: { code: "USE_COMPONENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
