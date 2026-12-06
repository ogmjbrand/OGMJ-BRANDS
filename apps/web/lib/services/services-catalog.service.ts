/**
 * OGMJ BRANDS — Services Catalog Service
 *
 * `services` has business-member RLS (two redundant-but-safe `ALL`
 * policies, `policy_all` and `services_business_member`) since baseline,
 * but had zero consuming application code.
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export type ServicePriceType = "fixed" | "hourly" | "custom";

export interface Service {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number | null;
  currency: string;
  price_type: ServicePriceType;
  is_active: boolean;
  tags: string[];
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface CreateServiceInput {
  name: string;
  description?: string;
  category?: string;
  price?: number | null;
  currency?: string;
  price_type?: ServicePriceType;
  tags?: string[];
}

export async function listServices(
  businessId: string,
  options?: { includeInactive?: boolean }
): Promise<APIResponse<Service[]>> {
  try {
    const supabase = createClient();

    let query = supabase.from("services").select("*").eq("business_id", businessId);

    if (!options?.includeInactive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as Service[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list services";
    return {
      success: false,
      error: { code: "LIST_SERVICES_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createService(
  businessId: string,
  input: CreateServiceInput
): Promise<APIResponse<Service>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("services")
      .insert({
        ...input,
        currency: input.currency || "NGN",
        price_type: input.price_type || "fixed",
        business_id: businessId,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as Service,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Service creation failed";
    return {
      success: false,
      error: { code: "CREATE_SERVICE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateService(
  businessId: string,
  serviceId: string,
  updates: Partial<CreateServiceInput> & { is_active?: boolean }
): Promise<APIResponse<Service>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("services")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", serviceId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as Service,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Service update failed";
    return {
      success: false,
      error: { code: "UPDATE_SERVICE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteService(
  businessId: string,
  serviceId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("services")
      .delete()
      .eq("id", serviceId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Service deletion failed";
    return {
      success: false,
      error: { code: "DELETE_SERVICE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
