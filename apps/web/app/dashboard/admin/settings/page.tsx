'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, Trash2, Settings } from 'lucide-react';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  getPlatformAdminStatus,
  claimFirstPlatformAdmin,
  listPlatformSettings,
  createPlatformSetting,
  updatePlatformSettingValue,
  deletePlatformSetting,
  type PlatformAdminStatus,
  type PlatformSetting,
} from '@/lib/services/admin.service';

function formatValue(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export default function AdminSettingsPage() {
  const [status, setStatus] = useState<PlatformAdminStatus | null>(null);
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [newForm, setNewForm] = useState({ key: '', value: '', description: '' });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const adminStatus = await getPlatformAdminStatus();
    setStatus(adminStatus);

    if (adminStatus.isCurrentUserAdmin) {
      const result = await listPlatformSettings();
      if (result.success && result.data) setSettings(result.data);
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

  function startEdit(setting: PlatformSetting) {
    setEditingKey(setting.key);
    setEditingValue(formatValue(setting.value));
    setError(null);
  }

  async function handleSaveEdit(key: string) {
    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(editingValue);
    } catch {
      setError('Value must be valid JSON (e.g. true, 42, "text", or { "x": 1 }).');
      return;
    }
    setSavingKey(key);
    setError(null);
    const result = await updatePlatformSettingValue(key, parsedValue);
    if (result.success) {
      setEditingKey(null);
      setMessage(`Updated "${key}".`);
      await load();
    } else {
      setError(result.error?.message || 'Failed to update setting');
    }
    setSavingKey(null);
  }

  async function handleDelete(key: string) {
    if (!confirm(`Delete the "${key}" setting?`)) return;
    await deletePlatformSetting(key);
    load();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.key.trim()) return;
    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(newForm.value);
    } catch {
      setError('Value must be valid JSON (e.g. true, 42, "text", or { "x": 1 }).');
      return;
    }
    setCreating(true);
    setError(null);
    const result = await createPlatformSetting({
      key: newForm.key.trim(),
      value: parsedValue,
      description: newForm.description || undefined,
    });
    if (result.success) {
      setNewForm({ key: '', value: '', description: '' });
      setMessage('Setting created.');
      await load();
    } else {
      setError(result.error?.message || 'Failed to create setting');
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
              Nobody has claimed admin access on this platform. Claim it now to manage platform settings.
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
      <div>
        <h1 className="text-2xl font-semibold text-white">Platform Settings</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">Global key/value configuration for the OGMJ platform (feature toggles, limits, and the like).</p>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}
      {message ? <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm text-[#10B981]">{message}</div> : null}

      <SectionPanel title="New setting">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Key (e.g. maintenance_mode)"
              value={newForm.key}
              onChange={(e) => setNewForm((f) => ({ ...f, key: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newForm.description}
              onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder='Value as JSON (e.g. true, 42, "text", or { "x": 1 })'
            value={newForm.value}
            onChange={(e) => setNewForm((f) => ({ ...f, value: e.target.value }))}
            className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 font-mono text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <Settings className="h-4 w-4" />
            {creating ? 'Creating…' : 'Create setting'}
          </button>
        </form>
      </SectionPanel>

      <SectionPanel title="Settings" subtitle={`${settings.length} setting${settings.length === 1 ? '' : 's'}`}>
        {settings.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No platform settings yet.</p>
        ) : (
          <div className="space-y-2">
            {settings.map((setting) => (
              <div key={setting.id} className="rounded-xl bg-[#11151E] px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-white">{setting.key}</p>
                    {setting.description ? <p className="text-xs text-[#F8F9FA]/50">{setting.description}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {editingKey === setting.key ? (
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(setting.key)}
                        disabled={savingKey === setting.key}
                        className="rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20 disabled:opacity-60"
                      >
                        {savingKey === setting.key ? 'Saving…' : 'Save'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(setting)}
                        className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-[#F8F9FA]/70 transition hover:bg-white/5"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(setting.key)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {editingKey === setting.key ? (
                  <textarea
                    rows={3}
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#0B0E13] px-3 py-2 font-mono text-xs text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                  />
                ) : (
                  <pre className="mt-2 overflow-x-auto rounded-xl bg-[#0B0E13] px-3 py-2 font-mono text-xs text-[#F8F9FA]/70">
                    {formatValue(setting.value)}
                  </pre>
                )}
                {setting.updated_at ? (
                  <p className="mt-1 text-[10px] text-[#F8F9FA]/30">Updated {new Date(setting.updated_at).toLocaleString()}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
