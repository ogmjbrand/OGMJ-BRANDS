/**
 * OGMJ BRANDS — Custom Permission Roles Service
 *
 * `permission_roles` / `user_role_assignments` have had RLS since baseline
 * (owner-only writes on roles, owner/admin writes on assignments, any
 * business member can read) but zero consuming application code. This is
 * a separate, more granular layer on top of the existing `business_role`
 * (owner/admin/manager/member) system in team.service.ts -- a business
 * owner can define custom roles with a free-form permissions list and
 * assign them to members, without changing anyone's base business_role.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse } from "../types";

export interface PermissionRole {
  id: string;
  business_id: string | null;
  name: string;
  description: string | null;
  is_system: boolean;
  permissions: string[];
  color: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePermissionRoleInput {
  name: string;
  description?: string;
  permissions?: string[];
  color?: string;
}

export interface RoleAssignment {
  id: string;
  business_id: string;
  user_id: string;
  role_id: string;
  assigned_by: string | null;
  created_at: string;
  permission_roles?: { id: string; name: string; color: string } | null;
}

export async function listPermissionRoles(businessId: string): Promise<APIResponse<PermissionRole[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("permission_roles")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as PermissionRole[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list permission roles";
    return {
      success: false,
      error: { code: "LIST_PERMISSION_ROLES_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function createPermissionRole(
  businessId: string,
  input: CreatePermissionRoleInput
): Promise<APIResponse<PermissionRole>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("permission_roles")
      .insert({
        ...input,
        business_id: businessId,
        is_system: false,
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as PermissionRole,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Permission role creation failed";
    return {
      success: false,
      error: { code: "CREATE_PERMISSION_ROLE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function updatePermissionRole(
  roleId: string,
  updates: Partial<CreatePermissionRoleInput>
): Promise<APIResponse<PermissionRole>> {
  try {
    const supabase = createClient();

    const { data, error } = await (supabase as any)
      .from("permission_roles")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", roleId)
      .eq("is_system", false)
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      data: data as unknown as PermissionRole,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Permission role update failed";
    return {
      success: false,
      error: { code: "UPDATE_PERMISSION_ROLE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function deletePermissionRole(roleId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase.from("permission_roles").delete().eq("id", roleId).eq("is_system", false);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Permission role deletion failed";
    return {
      success: false,
      error: { code: "DELETE_PERMISSION_ROLE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function listRoleAssignments(businessId: string): Promise<APIResponse<RoleAssignment[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("user_role_assignments")
      .select("*, permission_roles(id, name, color)")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: (data as unknown as RoleAssignment[]) || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list role assignments";
    return {
      success: false,
      error: { code: "LIST_ROLE_ASSIGNMENTS_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function assignRole(
  businessId: string,
  userId: string,
  roleId: string
): Promise<APIResponse<RoleAssignment>> {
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
      .from("user_role_assignments")
      .insert({
        business_id: businessId,
        user_id: userId,
        role_id: roleId,
        assigned_by: user.id,
      })
      .select("*, permission_roles(id, name, color)")
      .single();

    if (error) {
      if ((error as any).code === "23505") {
        return {
          success: false,
          error: { code: "ALREADY_ASSIGNED", message: "This member already has that role" },
          timestamp: new Date().toISOString(),
        };
      }
      throw error;
    }

    return {
      success: true,
      data: data as unknown as RoleAssignment,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to assign role";
    return {
      success: false,
      error: { code: "ASSIGN_ROLE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function unassignRole(businessId: string, assignmentId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();

    const { error } = await supabase
      .from("user_role_assignments")
      .delete()
      .eq("id", assignmentId)
      .eq("business_id", businessId);

    if (error) throw error;

    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove role assignment";
    return {
      success: false,
      error: { code: "UNASSIGN_ROLE_ERROR", message },
      timestamp: new Date().toISOString(),
    };
  }
}
