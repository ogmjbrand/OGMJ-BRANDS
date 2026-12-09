'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Webhook as WebhookIcon, AlertCircle, Trash2, Copy, RefreshCw, History } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  regenerateWebhookSecret,
  listWebhookLogs,
  listWebhookEvents,
} from '@/lib/services/webhooks.service';
import type { Webhook, WebhookLog } from '@/lib/types';

const EVENTS = listWebhookEvents();

export default function WebhooksPage() {
  const { currentBusiness } = useBusinessContext();
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newEvents, setNewEvents] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [logsWebhook, setLogsWebhook] = useState<Webhook | null>(null);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  async function load() {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listWebhooks(currentBusiness.id);
    if (result.success && result.data) {
      setWebhooks(result.data);
    } else {
      setError(result.error?.message || 'Failed to load webhooks');
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [currentBusiness]);

  function toggleNewEvent(event: string) {
    setNewEvents((prev) => (prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]));
  }

  async function handleCreate() {
    if (!currentBusiness || !newName.trim() || !newUrl.trim() || newEvents.length === 0 || creating) return;
    setCreating(true);
    const result = await createWebhook(currentBusiness.id, {
      name: newName.trim(),
      url: newUrl.trim(),
      events: newEvents,
    });
    setCreating(false);
    if (result.success) {
      setShowCreateModal(false);
      setNewName('');
      setNewUrl('');
      setNewEvents([]);
      load();
    } else {
      alert(result.error?.message || 'Failed to create webhook');
    }
  }

  async function handleToggleActive(webhook: Webhook) {
    if (!currentBusiness) return;
    const result = await updateWebhook(currentBusiness.id, webhook.id, { is_active: !webhook.is_active });
    if (result.success) {
      setWebhooks((prev) => prev.map((w) => (w.id === webhook.id ? { ...w, is_active: !w.is_active } : w)));
    } else {
      alert(result.error?.message || 'Failed to update webhook');
    }
  }

  async function handleRegenerateSecret(webhook: Webhook) {
    if (!currentBusiness) return;
    if (!confirm('Regenerate this webhook\'s secret? The old secret will stop working immediately.')) return;
    const result = await regenerateWebhookSecret(currentBusiness.id, webhook.id);
    if (result.success && result.data) {
      setWebhooks((prev) => prev.map((w) => (w.id === webhook.id ? result.data! : w)));
    } else {
      alert(result.error?.message || 'Failed to regenerate secret');
    }
  }

  async function handleDelete(webhookId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this webhook? This cannot be undone.')) return;
    const result = await deleteWebhook(currentBusiness.id, webhookId);
    if (result.success) {
      setWebhooks((prev) => prev.filter((w) => w.id !== webhookId));
    } else {
      alert(result.error?.message || 'Failed to delete webhook');
    }
  }

  async function openLogs(webhook: Webhook) {
    if (!currentBusiness) return;
    setLogsWebhook(webhook);
    setLogsLoading(true);
    const result = await listWebhookLogs(currentBusiness.id, webhook.id);
    if (result.success && result.data) setLogs(result.data.items);
    setLogsLoading(false);
  }

  function copySecret(secret?: string | null) {
    if (!secret) return;
    navigator.clipboard?.writeText(secret).catch(() => {});
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Webhooks</h1>
          <p className="text-[#C8FF00]/70 mt-2">Configure outbound webhooks for events in your business</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Webhook
        </button>
      </div>

      <div className="rounded-lg border border-[#C8FF00]/20 bg-[#C8FF00]/5 p-4 text-sm text-[#C8FF00]/70">
        Webhooks configured here are not fired yet — nothing in the app currently triggers a delivery. This page manages
        configuration only; wiring up actual event delivery is a separate, deliberately scoped piece of work.
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
          <p className="text-[#FF6B6B] text-sm">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
        </div>
      ) : webhooks.length === 0 ? (
        <div className="bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl p-12 text-center">
          <WebhookIcon className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">No webhooks yet</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Create your first webhook
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {webhooks.map((webhook) => (
            <div key={webhook.id} className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white truncate">{webhook.name}</h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        webhook.is_active ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                      }`}
                    >
                      {webhook.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#C8FF00]/60 truncate">{webhook.url}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {webhook.events.map((event) => (
                      <span key={event} className="rounded-full bg-[#C8FF00]/10 px-2 py-0.5 text-xs text-[#C8FF00]">
                        {event}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#C8FF00]/50">
                    <span>Secret:</span>
                    <code className="rounded bg-[#07070A] px-2 py-0.5">{webhook.secret?.slice(0, 12)}…</code>
                    <button onClick={() => copySecret(webhook.secret)} title="Copy full secret" className="hover:text-[#C8FF00]">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => handleRegenerateSecret(webhook)} title="Regenerate secret" className="hover:text-[#C8FF00]">
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[#C8FF00]/40">
                    {webhook.last_fired_at ? `Last fired ${new Date(webhook.last_fired_at).toLocaleString()}` : 'Never fired'} ·{' '}
                    {webhook.failure_count} failure{webhook.failure_count === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => openLogs(webhook)}
                    title="View delivery logs"
                    className="rounded-lg border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 hover:bg-[#C8FF00]/10 transition"
                  >
                    <History className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(webhook)}
                    className="rounded-lg border border-[#C8FF00]/20 px-3 py-2 text-xs font-medium text-[#F8F9FA]/70 hover:bg-[#C8FF00]/10 transition"
                  >
                    {webhook.is_active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleDelete(webhook.id)}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="mb-4 text-xl font-bold text-white">New webhook</h2>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Name (e.g. Order notifications)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <input
                  type="text"
                  placeholder="https://example.com/webhook"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <div>
                  <p className="mb-2 text-xs font-medium text-[#C8FF00]/60">Events</p>
                  <div className="flex flex-wrap gap-2">
                    {EVENTS.map((event) => (
                      <button
                        key={event}
                        type="button"
                        onClick={() => toggleNewEvent(event)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          newEvents.includes(event)
                            ? 'bg-[#C8FF00] text-[#07070A]'
                            : 'bg-[#07070A] text-[#C8FF00]/60 border border-[#C8FF00]/20'
                        }`}
                      >
                        {event}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewName('');
                    setNewUrl('');
                    setNewEvents([]);
                  }}
                  className="flex-1 rounded-lg border border-[#C8FF00]/20 px-4 py-2 text-white hover:bg-[#C8FF00]/10 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim() || !newUrl.trim() || newEvents.length === 0 || creating}
                  className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] hover:bg-[#C8FF00]/90 transition disabled:opacity-50"
                >
                  {creating ? 'Creating…' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      {logsWebhook && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={() => setLogsWebhook(null)}>
            <div
              className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl border border-[#C8FF00]/20 bg-[#0E1116] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="mb-4 text-xl font-bold text-white">{logsWebhook.name} — delivery log</h2>
              {logsLoading ? (
                <div className="flex items-center justify-center p-8">
                  <div className="inline-block w-6 h-6 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
                </div>
              ) : logs.length === 0 ? (
                <p className="text-sm text-[#C8FF00]/50">No deliveries logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {logs.map((log) => (
                    <div key={log.id} className="rounded-lg border border-[#C8FF00]/10 bg-[#07070A] p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-white">{log.event}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            log.status === 'success'
                              ? 'bg-green-500/20 text-green-400'
                              : log.status === 'failed'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-[#C8FF00]/20 text-[#C8FF00]'
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#C8FF00]/50">{new Date(log.fired_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => setLogsWebhook(null)}
                className="mt-4 w-full rounded-lg border border-[#C8FF00]/20 px-4 py-2 text-white hover:bg-[#C8FF00]/10 transition"
              >
                Close
              </button>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
