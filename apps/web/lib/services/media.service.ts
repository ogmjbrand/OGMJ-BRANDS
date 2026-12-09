/**
 * OGMJ BRANDS — Media Library (client)
 *
 * `media` catalogs reusable assets (images, documents, etc.) by URL and
 * metadata (name, folder, alt text), scoped to a business. There is
 * deliberately no file-upload path here: the only general-purpose public
 * storage buckets in this project are `videos` and `voiceovers` (both
 * owned by the video-processing feature), and the `website-assets` bucket
 * referenced elsewhere in the codebase is prepared but not yet applied by
 * migration, and is specific to the website builder. Until a general
 * storage bucket exists, entries are registered by URL (an asset already
 * hosted somewhere, e.g. a CDN or a previously-uploaded file's public
 * link) rather than uploaded through this service.
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";

export interface MediaItem {
  id: string;
  business_id: string;
  uploaded_by: string | null;
  name: string;
  file_path: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  mime_type: string | null;
  folder: string | null;
  alt_text: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ListMediaFilters {
  folder?: string;
  search?: string;
}

export interface AddMediaByUrlInput {
  name: string;
  fileUrl: string;
  folder?: string;
  altText?: string;
  fileType?: string;
  mimeType?: string;
}

export interface UpdateMediaInput {
  name?: string;
  folder?: string;
  altText?: string;
}

export async function listMedia(businessId: string, filters?: ListMediaFilters): Promise<APIResponse<MediaItem[]>> {
  try {
    const supabase = createClient();
    let query = supabase
      .from("media")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (filters?.folder) query = query.eq("folder", filters.folder);
    if (filters?.search) query = query.ilike("name", `%${filters.search}%`);

    const { data, error } = await query.limit(500);
    if (error) {
      return { success: false, error: { code: "LIST_MEDIA_ERROR", message: error.message }, timestamp: new Date().toISOString() };
    }
    return { success: true, data: (data ?? []) as MediaItem[], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load media";
    return { success: false, error: { code: "LIST_MEDIA_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function addMediaByUrl(businessId: string, input: AddMediaByUrlInput): Promise<APIResponse<MediaItem>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();
    const { data, error } = await supabase
      .from("media")
      .insert({
        business_id: businessId,
        uploaded_by: user?.id ?? null,
        name: input.name,
        file_path: input.fileUrl,
        file_url: input.fileUrl,
        file_type: input.fileType ?? null,
        mime_type: input.mimeType ?? null,
        folder: input.folder || "general",
        alt_text: input.altText ?? null,
      })
      .select()
      .single();

    if (error) {
      return { success: false, error: { code: "ADD_MEDIA_ERROR", message: error.message }, timestamp: new Date().toISOString() };
    }
    return { success: true, data: data as MediaItem, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add media";
    return { success: false, error: { code: "ADD_MEDIA_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateMedia(businessId: string, id: string, input: UpdateMediaInput): Promise<APIResponse<MediaItem>> {
  try {
    const supabase = createClient();
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.folder !== undefined) patch.folder = input.folder;
    if (input.altText !== undefined) patch.alt_text = input.altText;

    const { data, error } = await supabase
      .from("media")
      .update(patch)
      .eq("id", id)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) {
      return { success: false, error: { code: "UPDATE_MEDIA_ERROR", message: error.message }, timestamp: new Date().toISOString() };
    }
    return { success: true, data: data as MediaItem, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update media";
    return { success: false, error: { code: "UPDATE_MEDIA_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteMedia(businessId: string, id: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("media").delete().eq("id", id).eq("business_id", businessId);
    if (error) {
      return { success: false, error: { code: "DELETE_MEDIA_ERROR", message: error.message }, timestamp: new Date().toISOString() };
    }
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete media";
    return { success: false, error: { code: "DELETE_MEDIA_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
