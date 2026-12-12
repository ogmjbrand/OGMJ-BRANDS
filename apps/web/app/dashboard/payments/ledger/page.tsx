'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, RotateCcw } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listPaymentTransactions,
  recordManualPayment,
  refundPaymentTransaction,
  type PaymentTransaction,
} from '@/lib/services/payment-transactions.service';

export default function PaymentLedgerPage() {
  const { currentBusiness } = useBusinessContext();
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({ amount: '', description: '', entityType: '', entityId: '', bankName: '', accountNumber: '', accountName: '' });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listPaymentTransactions(currentBusiness.id);
    if (result.success && result.data) setTransactions(result.data);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.amount) return;
    setRecording(true);
    setError(null);
    const result = await recordManualPayment({
      businessId: currentBusiness.id,
      amount: Number(form.amount),
      description: form.description || undefined,
      entityType: form.entityType || undefined,
      entityId: form.entityId || undefined,
      bankName: form.bankName || undefined,
      accountNumber: form.accountNumber || undefined,
      accountName: form.accountName || undefined,
    });
    if (result.success) {
      setForm({ amount: '', description: '', entityType: '', entityId: '', bankName: '', accountNumber: '', accountName: '' });
      setMessage('Payment recorded.');
      load();
    } else {
      setError(result.error?.message || 'Failed to record payment');
    }
    setRecording(false);
  }

  async function handleRefund(id: string) {
    const reason = window.prompt('Reason for refund (optional):') || '';
    setBusyId(id);
    const result = await refundPaymentTransaction(id, reason);
    if (result.success) load();
    else setError(result.error?.message || 'Failed to refund payment');
    setBusyId(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Payment Ledger</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Record and track payments received outside of your subscription billing — bank transfers, marketplace
          orders, bookings, and more — in one ledger, with refund tracking.
        </p>
      </div>

      <SectionPanel title="Record a payment">
        <form onSubmit={handleRecord} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="number"
              required
              min="0"
              step="0.01"
              placeholder="Amount"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Entity type (e.g. marketplace_order, appointment)"
              value={form.entityType}
              onChange={(e) => setForm((f) => ({ ...f, entityType: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Entity ID (optional)"
              value={form.entityId}
              onChange={(e) => setForm((f) => ({ ...f, entityId: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Bank name (optional)"
              value={form.bankName}
              onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Account number (optional)"
              value={form.accountNumber}
              onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Account name (optional)"
              value={form.accountName}
              onChange={(e) => setForm((f) => ({ ...f, accountName: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
          </div>
          <button
            type="submit"
            disabled={recording}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <Wallet className="h-4 w-4" />
            {recording ? 'Recording…' : 'Record payment'}
          </button>
          {error ? <p className="text-xs text-red-400">{error}</p> : null}
          {message ? <p className="text-xs text-[#10B981]">{message}</p> : null}
        </form>
      </SectionPanel>

      <SectionPanel
        title="Ledger"
        subtitle={loading ? undefined : `${transactions.length} transaction${transactions.length === 1 ? '' : 's'}`}
      >
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : transactions.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No transactions yet.</p>
        ) : (
          <div className="space-y-2">
            {transactions.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">
                    {t.currency} {Number(t.amount).toLocaleString()}
                    {t.description ? ` · ${t.description}` : ''}
                  </p>
                  <p className="text-xs text-[#F8F9FA]/50">
                    {t.entity_type ? `${t.entity_type} · ` : ''}
                    {t.payment_method || t.provider}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#F8F9FA]/40">
                    <span
                      className={
                        t.status === 'completed'
                          ? 'text-[#10B981]'
                          : t.status === 'refunded'
                            ? 'text-red-400'
                            : 'text-[#C8FF00]'
                      }
                    >
                      {t.status}
                    </span>
                  </p>
                </div>
                {t.status === 'completed' ? (
                  <button
                    type="button"
                    onClick={() => handleRefund(t.id)}
                    disabled={busyId === t.id}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Refund
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
