/**
 * OGMJ BRANDS — Sequence Enrollments Service
 *
 * `email_sequences` and `email_sequence_steps` are already built (sequence
 * CRUD, a step editor), but nothing ever enrolled a contact in a sequence --
 * `sequence_enrollments` existed in the schema with full RLS since baseline
 * but had zero consuming code. The sequences dashboard already displays
 * `total_enrolled`/`total_completed`/`total_unsubscribed` (denormalized
 * counters on `email_sequences`), which this keeps in sync.
 *
 * Deliberately NOT included: anything that actually advances `current_step`
 * or sends the next step's email at `next_send_at`. That's a scheduler/
 * dispatcher (same category of work as the outbound-webhooks dispatcher
 * already deferred elsewhere in this sweep) -- a cron-style job walking due
 * enrollments and sending mail, which doesn't exist anywhere in this
 * codebase yet. This only covers enrollment management: who's in a
 * sequence, their status, and letting a business user pause/resume/remove
 * them by hand.
 */

import { createClient } from "../supabase/client";
import type { APIResponse, Contact } from "../types";

export type SequenceEnrollmentStatus = "active" | "paused" | "completed" | "unsubscribed" | "bounced" | "failed";

export interface SequenceEnrollment {
  id: string;
  sequence_id: string;
  business_id: string;
  contact_id: string;
  current_step: number;
  status: SequenceEnrollmentStatus;
  enrolled_at: string;
  next_send_at?: string;
  completed_at?: string;
  unsubscribed_at?: string;
  metadata: Record<string, any>;
}

export interface SequenceEnrollmentRow extends SequenceEnrollment {
  contact: Contact | null;
}

export async function listEnrollments(
  businessId: string,
  sequenceId: string
): Promise<APIResponse<SequenceEnrollmentRow[]>> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("sequence_enrollments")
      .select("*, contact:contacts(*)")
      .eq("sequence_id", sequenceId)
      .eq("business_id", businessId)
      .order("enrolled_at", { ascending: false });

    if (error) throw error;

    return { success: true, data: (data as any) || [], timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load enrollments";
    return { success: false, error: { code: "LIST_ENROLLMENTS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

async function refreshSequenceCounters(sequenceId: string): Promise<void> {
  const supabase = createClient();
  const { data } = await supabase.from("sequence_enrollments").select("status").eq("sequence_id", sequenceId);

  const rows = data || [];
  const total_enrolled = rows.length;
  const total_completed = rows.filter((r: any) => r.status === "completed").length;
  const total_unsubscribed = rows.filter((r: any) => r.status === "unsubscribed").length;

  await (supabase as any)
    .from("email_sequences")
    .update({ total_enrolled, total_completed, total_unsubscribed })
    .eq("id", sequenceId);
}

export async function enrollContact(
  businessId: string,
  sequenceId: string,
  contactId: string
): Promise<APIResponse<SequenceEnrollment>> {
  try {
    const supabase = createClient();
    const { data, error } = await (supabase as any)
      .from("sequence_enrollments")
      .insert({ sequence_id: sequenceId, business_id: businessId, contact_id: contactId })
      .select()
      .single();

    if (error) {
      // 23505 = unique_violation on (sequence_id, contact_id) -- already enrolled.
      if (error.code === "23505") {
        throw new Error("This contact is already enrolled in this sequence");
      }
      throw error;
    }

    await refreshSequenceCounters(sequenceId);

    return { success: true, data, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to enroll contact";
    return { success: false, error: { code: "ENROLL_CONTACT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function updateEnrollmentStatus(
  businessId: string,
  enrollmentId: string,
  sequenceId: string,
  status: SequenceEnrollmentStatus
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const updates: Record<string, any> = { status };
    if (status === "completed") updates.completed_at = new Date().toISOString();
    if (status === "unsubscribed") updates.unsubscribed_at = new Date().toISOString();

    const { error } = await (supabase as any)
      .from("sequence_enrollments")
      .update(updates)
      .eq("id", enrollmentId)
      .eq("business_id", businessId);

    if (error) throw error;

    await refreshSequenceCounters(sequenceId);

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update enrollment";
    return { success: false, error: { code: "UPDATE_ENROLLMENT_STATUS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function removeEnrollment(
  businessId: string,
  enrollmentId: string,
  sequenceId: string
): Promise<APIResponse<null>> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("sequence_enrollments").delete().eq("id", enrollmentId).eq("business_id", businessId);

    if (error) throw error;

    await refreshSequenceCounters(sequenceId);

    return { success: true, data: null, timestamp: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove enrollment";
    return { success: false, error: { code: "REMOVE_ENROLLMENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
