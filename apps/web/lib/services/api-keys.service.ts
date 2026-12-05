/**
 * OGMJ BRANDS — API Keys Service
 */

import type { APIResponse } from "../types";

export const API_KEY_SCOPES = ["read", "write", "admin"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateApiKeyInput {
  name: string;
  scopes: ApiKeyScope[];
  expiresAt?: string;
}

export interface CreateApiKeyResult extends ApiKey {
  // Only ever returned once, at creation time. The server never returns
  // this again -- only key_hash is stored, so a lost key means revoking
  // it and creating a new one.
  plaintextKey: string;
}

export async function listApiKeys(
  businessId: string
): Promise<APIResponse<ApiKey[]>> {
  try {
    const response = await fetch(
      `/api/settings/api-keys?businessId=${encodeURIComponent(businessId)}`,
      { method: "GET" }
    );
    const data = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: "LIST_API_KEYS_ERROR", message: data.error || "Failed to list API keys" },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: data.data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list API keys";
    return { success: false, error: { code: "LIST_API_KEYS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createApiKey(
  businessId: string,
  input: CreateApiKeyInput
): Promise<APIResponse<CreateApiKeyResult>> {
  try {
    const response = await fetch(
      `/api/settings/api-keys?businessId=${encodeURIComponent(businessId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }
    );
    const data = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: "CREATE_API_KEY_ERROR", message: data.error || "Failed to create API key" },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: data.data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create API key";
    return { success: false, error: { code: "CREATE_API_KEY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function revokeApiKey(
  businessId: string,
  keyId: string
): Promise<APIResponse<null>> {
  try {
    const response = await fetch(
      `/api/settings/api-keys?businessId=${encodeURIComponent(businessId)}&keyId=${encodeURIComponent(keyId)}`,
      { method: "DELETE" }
    );
    const data = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: { code: "REVOKE_API_KEY_ERROR", message: data.error || "Failed to revoke API key" },
        timestamp: new Date().toISOString(),
      };
    }
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to revoke API key";
    return { success: false, error: { code: "REVOKE_API_KEY_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
