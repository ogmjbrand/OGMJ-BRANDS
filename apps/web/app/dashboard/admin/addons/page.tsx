'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, Plus } from 'lucide-react';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  getPlatformAdminStatus,
  claimFirstPlatformAdmin,
  type PlatformAdminStatus,
} from '@/lib/services/admin.service';
import {
  listAllAddonsAdmin,
  createAddon,
  setAddonActive,
  type PlanAddon,
} from '@/lib/services/addons.service';

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
}

export default function AdminAddonsPage() {
  const [status, setStatus] = useState<PlatformAdminStatus | null>(null);
  const [addons, setAddons] = useState<PlanAddon[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', key: '', description: '', price: '0', featureKey: '' });

  const load = useCallback(async () => {
    setLoading(true);
    const adminStatus = await getPlatformAdminStatus();
    setStatus(adminStatus);

    if (adminStatus.isCurrentUserAdmin) {
      const result = await listAllAddonsAdmin();
      if (result.success && result.data) setAddons(result.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleClaim() {
    setClaiming(true);
    setError(null);
    const result = await claimFirstPlatformAdmin();
    if (result.success) {
      await load();
    } else {
      setError(result.error || 'Failed to claim admin access');
    }
    setClaiming(false);
  }

  async function handleToggle(addon: PlanAddon) {
    setTogglingId(addon.id);
    const result = await setAddonActive(addon.id, !addon.isActive);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to update add-on');
    }
    setTogglingId(null);
  }

  async function handleCreate() {
    if (!form.name || !form.key || !form.featureKey) {
      setError('Name, key and feature key are required');
      return;
    }
    setCreating(true);
    setError(null);
    const result = await createAddon({
      name: form.name,
      key: form.key,
      description: form.description || undefined,
      price: Number(form.price) || 0,
      featureKey: form.featureKey,
    });
    if (result.success) {
      setForm({ name: '', key: '', description: '', price: '0', featureKey: '' });
      setShowForm(false);
      await load();
    } else {
      setError(result.error?.message || 'Failed to create add-on');
    }
    setCreating(false);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-[#F8F9FA]/60">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!status?.isCurrentUserAdmin) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-[1.75rem] border border-[#C8FF00]/10 bg-[#0E1116]/90 p-8 text-center">
        {status?.hasAnyAdmin ? (
          <>
            <ShieldAlert className="mx-auto h-8 w-8 text-red-400" />
            <h1 className="text-lg font-semibold text-white">Admin access required</h1>
            <p className="text-sm text-[#F8F9FA]/60">This area is restricted to OGMJ platform admins.</p>
          </>
        ) : (
          <>
            <ShieldCheck className="mx-auto h-8 w-8 text-[#C8FF00]" />
            <h1 className="text-lg font-semibold text-white">No platform admin yet</h1>
            <p className="text-sm text-[#F8F9FA]/60">
              Nobody has claimed admin access on this platform. Claim it now to manage the add-ons catalog.
            </p>
            <button
              type="button"
              onClick={handleClaim}
              disabled={claiming}
              className="w-full rounded-2xl bg-[#C8FF00] py-2.5 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
            >
              {claiming ? 'Claiming…' : 'Claim admin access'}
            </button>
            {error ? <p className="text-xs text-red-400">{error}</p> : null}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Billing Add-ons</h1>
          <p className="mt-1 text-sm text-[#F8F9FA]/60">Manage the catalog of add-ons businesses can activate.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
        >
          <Plus className="h-3.5 w-3.5" />
          New add-on
        </button>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      {showForm ? (
        <SectionPanel title="New add-on" subtitle="Create a new purchasable add-on">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              className="rounded-xl bg-[#11151E] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <input
              className="rounded-xl bg-[#11151E] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Key (e.g. extra_seats)"
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
            />
            <input
              className="rounded-xl bg-[#11151E] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Feature key"
              value={form.featureKey}
              onChange={(e) => setForm((f) => ({ ...f, featureKey: e.target.value }))}
            />
            <input
              className="rounded-xl bg-[#11151E] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Price (0 for free)"
              type="number"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
            <input
              className="sm:col-span-2 rounded-xl bg-[#11151E] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={creating}
            className="mt-3 rounded-xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            {creating ? 'Creating…' : 'Create add-on'}
          </button>
        </SectionPanel>
      ) : null}

      <SectionPanel title="Catalog" subtitle={`${addons.length} add-ons`}>
        {addons.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No add-ons yet.</p>
        ) : (
          <div className="space-y-2">
            {addons.map((addon) => (
              <div key={addon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">{addon.name}</p>
                  <p className="text-xs text-[#F8F9FA]/50">
                    {addon.key} · {formatMoney(addon.price, addon.currency)}/{addon.interval}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggle(addon)}
                  disabled={togglingId === addon.id}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                    addon.isActive
                      ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20'
                      : 'border-[#F8F9FA]/20 bg-[#F8F9FA]/5 text-[#F8F9FA]/60 hover:bg-[#F8F9FA]/10'
                  }`}
                >
                  {addon.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
