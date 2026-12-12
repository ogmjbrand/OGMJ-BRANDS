/**
 * OGMJ BRANDS — Payment Transactions Service (client)
 *
 * `payment_transactions` is a generic, polymorphic payment ledger (any
 * entity_type/entity_id — marketplace orders, appointments, products,
 * services), distinct from the narrowly subscription-billing-scoped
 * `transactions` table. No entity in this app currently records a payment
 * against it, so this service covers manually recording a payment (e.g. a
 * bank transfer) against any entity and tracking refunds — not a new
 * gateway checkout integration, which is out of scope here.
 */

import type { APIResponse } from "../types";

export type PaymentTransactionStatus = "pending" | "completed" | "failed" | "refunded";

export interface PaymentTransaction {
  id: string;
  business_id: string;
  user_id: string | null;
  reference: string;
  type: string;
  provider: string;
  provider_reference: string | null;
  amount: number;
  fee: number;
  net_amount: number;
  currency: string;
  status: PaymentTransactionStatus;
  description: string | null;
  entity_type: string | null;
  entity_id: string | null;
  payment_method: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  paid_at: string | null;
  failed_at: string | null;
  refunded_at: string | null;
  refund_reason: string | null;
  created_at: string;
  updated_at: string;
}

async function parseResponse<T>(response: Response, fallbackCode: string): Promise<APIResponse<T>> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      error: { code: fallbackCode, message: body?.error || "Request failed" },
      timestamp: new Date().toISOString(),
    };
  }
  return { success: true, data: body.data, timestamp: new Date().toISOString() };
}

export async function listPaymentTransactions(businessId: string): Promise<APIResponse<PaymentTransaction[]>> {
  try {
    const response = await fetch(`/api/payments/transactions?businessId=${encodeURIComponent(businessId)}`);
    return parseResponse(response, "LIST_PAYMENT_TRANSACTIONS_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load transactions";
    return { success: false, error: { code: "LIST_PAYMENT_TRANSACTIONS_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function recordManualPayment(input: {
  businessId: string;
  amount: number;
  currency?: string;
  description?: string;
  entityType?: string;
  entityId?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}): Promise<APIResponse<PaymentTransaction>> {
  try {
    const response = await fetch("/api/payments/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseResponse(response, "RECORD_PAYMENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to record payment";
    return { success: false, error: { code: "RECORD_PAYMENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}

export async function refundPaymentTransaction(id: string, reason: string): Promise<APIResponse<PaymentTransaction>> {
  try {
    const response = await fetch(`/api/payments/transactions/${id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    return parseResponse(response, "REFUND_PAYMENT_ERROR");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to refund payment";
    return { success: false, error: { code: "REFUND_PAYMENT_ERROR", message }, timestamp: new Date().toISOString() };
  }
}
