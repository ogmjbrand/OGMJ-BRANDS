/**
 * OGMJ BRANDS — Workspaces Service
 *
 * `workspaces` and `workspace_members` existed in the schema with full RLS
 * since baseline but had no consuming code: no page, no hooks. They let a
 * business subdivide its flat team (`business_members`) into named groups
 * -- departments, projects, client teams -- each with its own member roles.
 *
 * NOTE: `workspaces.created_by` has a stray `UNIQUE(created_by)` constraint
 * in the DB, which (read literally) would let any one user create at most
 * one workspace across the ENTIRE platform, not just per business. That
 * looks like a schema bug rather than an intended limit, but fixing it
 * needs a migration, which this PR doesn't include. Working around it: we
 * simply never set `created_by` on insert (the column is nullable, and
 * Postgres treats multiple NULLs in a UNIQUE column as non-conflicting).
 */

import { createClient } from "../supabase/client";
import { slugForAttempt, slugify } from "../utils/slug";
import type { APIResponse, Workspace, WorkspaceMember, WorkspaceMemberRole } from "../types";

const MAX_SLUG_ATTEMPTS = 5;

export async function listWorkspaces(businessId: string): Promise<APIResponse<Workspace[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("workspaces")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load workspaces";
    return { success: false, error: { code: "LIST_WORKSPACES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createWorkspace(
  businessId: string,
  input: { name: string; description?: string; color?: string; icon?: string }
): Promise<APIResponse<Workspace>> {
  try {
    const supabase = createClient();
    const base = slugify(input.name) || "workspace";

    let lastError: any = null;
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
      const { data, error } = await (supabase as any)
        .from("workspaces")
        .insert({
          business_id: businessId,
          name: input.name,
          description: input.description,
          slug: slugForAttempt(base, attempt),
          color: input.color || "#10B981",
          icon: input.icon,
        })
        .select()
        .single();

      if (!error) {
        return { success: true, data, timestamp: new Date().toISOString() };
      }
      // 23505 = unique_violation (business_id, slug) -- retry with the next suffix.
      if (error.code !== "23505") throw error;
      lastError = error;
    }
    throw lastError;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create workspace";
    return { success: false, error: { code: "CREATE_WORKSPACE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateWorkspace(
  businessId: string,
  workspaceId: string,
  updates: Partial<{ name: string; description: string; color: string; icon: string }>
): Promise<APIResponse<Workspace>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("workspaces")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", workspaceId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update workspace";
    return { success: false, error: { code: "UPDATE_WORKSPACE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function setDefaultWorkspace(businessId: string, workspaceId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error: clearError } = await (supabase as any)
      .from("workspaces")
      .update({ is_default: false })
      .eq("business_id", businessId)
      .neq("id", workspaceId);
    if (clearError) throw clearError;

    const { error: setError } = await (supabase as any)
      .from("workspaces")
      .update({ is_default: true })
      .eq("id", workspaceId)
      .eq("business_id", businessId);
    if (setError) throw setError;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to set default workspace";
    return { success: false, error: { code: "SET_DEFAULT_WORKSPACE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteWorkspace(businessId: string, workspaceId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("workspaces").delete().eq("id", workspaceId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete workspace";
    return { success: false, error: { code: "DELETE_WORKSPACE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function listWorkspaceMembers(businessId: string, workspaceId: string): Promise<APIResponse<WorkspaceMember[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("workspace_members")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("business_id", businessId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return { success: true, data: data || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load workspace members";
    return { success: false, error: { code: "LIST_WORKSPACE_MEMBERS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function addWorkspaceMember(
  businessId: string,
  workspaceId: string,
  userId: string,
  role: WorkspaceMemberRole = "member"
): Promise<APIResponse<WorkspaceMember>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("workspace_members")
      .insert({ workspace_id: workspaceId, business_id: businessId, user_id: userId, role })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add workspace member";
    return { success: false, error: { code: "ADD_WORKSPACE_MEMBER_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  userId: string,
  role: WorkspaceMemberRole
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await (supabase as any)
      .from("workspace_members")
      .update({ role })
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update member role";
    return { success: false, error: { code: "UPDATE_WORKSPACE_MEMBER_ROLE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function removeWorkspaceMember(workspaceId: string, userId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("workspace_members").delete().eq("workspace_id", workspaceId).eq("user_id", userId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove workspace member";
    return { success: false, error: { code: "REMOVE_WORKSPACE_MEMBER_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
