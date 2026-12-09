/**
 * OGMJ BRANDS — Client Projects Service
 *
 * `projects` has full RLS (business-member scoped) and a `status`/`priority`
 * CHECK constraint since baseline, but had zero consuming application code.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse, PaginatedResponse } from "../types";

export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "cancelled";
export type ProjectPriority = "low" | "medium" | "high";

export interface Project {
  id: string;
  business_id: string;
  client_id: string | null;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  budget: number | null;
  start_date: string | null;
  end_date: string | null;
  progress: number;
  tags: string[];
  assigned_to: string | null;
  color: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  clients?: { id: string; name: string } | null;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  client_id?: string | null;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  budget?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  tags?: string[];
  color?: string;
}

export async function listProjects(
  businessId: string,
  options?: { includeArchived?: boolean }
): Promise<APIResponse<PaginatedResponse<Project>>> {
  try {
    const supabase = createClient();

    let query = supabase
      .from("projects")
      .select("*, clients(id, name)", { count: "exact" })
      .eq("business_id", businessId);

    if (!options?.includeArchived) {
      query = query.eq("is_archived", false);
    }

    const { data, error, count } = await query.order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: {
        items: (data as unknown as Project[]) || [],
        total: count || 0,
        page: 1,
        pageSize: count || 0,
        hasNextPage: false,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list projects";
    return {
      success: false,
      error: { code: "LIST_PROJECTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createProject(
  businessId: string,
  input: CreateProjectInput
): Promise<APIResponse<Project>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();

    if (!user) {
      return {
        success: false,
        error: { code: "UNAUTHORIZED", message: "User not authenticated" },
        timestamp: new Date().toISOString(),
      };
    }

    const { data, error } = await (supabase as any)
      .from("projects")
      .insert({
        ...input,
        client_id: input.client_id || null,
        business_id: businessId,
      })
      .select("*, clients(id, name)")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as Project,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Project creation failed";
    return {
      success: false,
      error: { code: "CREATE_PROJECT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updateProject(
  businessId: string,
  projectId: string,
  updates: Partial<CreateProjectInput> & { progress?: number; is_archived?: boolean }
): Promise<APIResponse<Project>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("projects")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", projectId)
      .eq("business_id", businessId)
      .select("*, clients(id, name)")
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as Project,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Project update failed";
    return {
      success: false,
      error: { code: "UPDATE_PROJECT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deleteProject(
  businessId: string,
  projectId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Project deletion failed";
    return {
      success: false,
      error: { code: "DELETE_PROJECT_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listClientsForPicker(
  businessId: string
): Promise<APIResponse<{ id: string; name: string }[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("clients")
      .select("id, name")
      .eq("business_id", businessId)
      .order("name", { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as { id: string; name: string }[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list clients";
    return {
      success: false,
      error: { code: "LIST_CLIENTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
