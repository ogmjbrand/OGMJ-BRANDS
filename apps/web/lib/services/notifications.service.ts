/**
 * OGMJ BRANDS — In-app Notifications Service (client)
 */

import type { APIResponse } from "../types";
import { createClient } from "../supabase/client";

export type NotificationType = "info" | "success" | "warning" | "error";

export interface Notification {
  id: string;
  business_id: string;
  user_id: string | null;
  title: string;
  message: string;
  type: NotificationType;
  category: string;
  is_read: boolean;
  action_url: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

export async function listNotifications(businessId: string): Promise<APIResponse<Notification[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { success: true, data: (data || []) as Notification[], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load notifications";
    return { success: false, error: { code: "LIST_NOTIFICATIONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function markNotificationRead(businessId: string, notificationId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("business_id", businessId);

    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to mark notification read";
    return { success: false, error: { code: "MARK_NOTIFICATION_READ_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function markAllNotificationsRead(businessId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("business_id", businessId)
      .eq("is_read", false);

    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to mark notifications read";
    return { success: false, error: { code: "MARK_ALL_NOTIFICATIONS_READ_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function deleteNotification(businessId: string, notificationId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId)
      .eq("business_id", businessId);

    if (error) throw error;
    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete notification";
    return { success: false, error: { code: "DELETE_NOTIFICATION_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
