/**
 * OGMJ BRANDS — Email Templates Service
 *
 * `email_templates` existed in the schema with full RLS since baseline but
 * had zero consuming code. `email_campaigns` (and its send route) already
 * exist, so this is the natural missing piece: a reusable template library
 * a business can pick from when composing a campaign, rather than typing
 * subject/body from scratch every time.
 */

import { createClient } from "../supabase/client";
import { getCurrentUser } from "../auth";
import type { APIResponse } from "../types";

export interface EmailTemplate {
  id: string;
  business_id: string;
  owner_id: string;
  name: string;
  subject: string;
  preview_text?: string;
  html_body: string;
  text_body?: string;
  variables: string[];
  category: string;
  created_at: string;
  updated_at: string;
}

export async function listEmailTemplates(businessId: string): Promise<APIResponse<EmailTemplate[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("email_templates")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: (data as any) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load email templates";
    return { success: false, error: { code: "LIST_EMAIL_TEMPLATES_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function createEmailTemplate(
  businessId: string,
  input: { name: string; subject: string; htmlBody: string; textBody?: string; previewText?: string; category?: string; variables?: string[] }
): Promise<APIResponse<EmailTemplate>> {
  try {
    const supabase = createClient();
    const user = await getCurrentUser();
    if (!user) throw new Error("Not signed in");

    const { data, error } = await (supabase as any)
      .from("email_templates")
      .insert({
        business_id: businessId,
        owner_id: user.id,
        name: input.name,
        subject: input.subject,
        html_body: input.htmlBody,
        text_body: input.textBody,
        preview_text: input.previewText,
        category: input.category || "transactional",
        variables: input.variables || [],
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create email template";
    return { success: false, error: { code: "CREATE_EMAIL_TEMPLATE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateEmailTemplate(
  businessId: string,
  templateId: string,
  updates: Partial<{ name: string; subject: string; html_body: string; text_body: string; preview_text: string; category: string; variables: string[] }>
): Promise<APIResponse<EmailTemplate>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("email_templates")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", templateId)
      .eq("business_id", businessId)
      .select()
      .single();

    if (error) throw error;

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update email template";
    return { success: false, error: { code: "UPDATE_EMAIL_TEMPLATE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function duplicateEmailTemplate(businessId: string, template: EmailTemplate): Promise<APIResponse<EmailTemplate>> {
  return createEmailTemplate(businessId, {
    name: `${template.name} (copy)`,
    subject: template.subject,
    htmlBody: template.html_body,
    textBody: template.text_body,
    previewText: template.preview_text,
    category: template.category,
    variables: template.variables,
  });
}

export async function deleteEmailTemplate(businessId: string, templateId: string): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("email_templates").delete().eq("id", templateId).eq("business_id", businessId);

    if (error) throw error;

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete email template";
    return { success: false, error: { code: "DELETE_EMAIL_TEMPLATE_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
