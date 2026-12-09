/**
 * OGMJ BRANDS — Product Variants Service
 *
 * `product_variants` has had RLS since baseline (business-member CRUD,
 * plus public read of variants belonging to an active product) but zero
 * consuming application code -- `useProducts` joins the table but never
 * reads the result. Variants are per-SKU options (size/color/etc.) on a
 * product, distinct from the product-level stock_quantity/track_stock
 * fields built in an earlier PR, which stay untouched here.
 */

import { createClient } from "../supabase/client";
import type { APIResponse } from "../types";

export interface ProductVariant {
  id: string;
  product_id: string;
  business_id: string;
  name: string;
  sku: string | null;
  options: Record<string, string>;
  price: number | null;
  compare_price: number | null;
  cost_price: number | null;
  stock_quantity: number;
  is_default: boolean;
  image_url: string | null;
  weight: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateProductVariantInput {
  name: string;
  sku?: string;
  options?: Record<string, string>;
  price?: number;
  compare_price?: number;
  cost_price?: number;
  stock_quantity?: number;
  is_default?: boolean;
  image_url?: string;
  weight?: number;
}

export async function listProductVariants(businessId: string, productId: string): Promise<APIResponse<ProductVariant[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("product_variants")
      .select("*")
      .eq("business_id", businessId)
      .eq("product_id", productId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as ProductVariant[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list product variants";
    return {
      success: false,
      error: { code: "LIST_PRODUCT_VARIANTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createProductVariant(
  businessId: string,
  productId: string,
  input: CreateProductVariantInput
): Promise<APIResponse<ProductVariant>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("product_variants")
      .insert({
        ...input,
        business_id: businessId,
        product_id: productId,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ProductVariant,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Product variant creation failed";
    return {
      success: false,
      error: { code: "CREATE_PRODUCT_VARIANT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateProductVariant(
  businessId: string,
  variantId: string,
  updates: Partial<CreateProductVariantInput> & { is_active?: boolean }
): Promise<APIResponse<ProductVariant>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("product_variants")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", variantId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as ProductVariant,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Product variant update failed";
    return {
      success: false,
      error: { code: "UPDATE_PRODUCT_VARIANT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteProductVariant(businessId: string, variantId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase.from("product_variants").delete().eq("id", variantId).eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete product variant";
    return {
      success: false,
      error: { code: "DELETE_PRODUCT_VARIANT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
