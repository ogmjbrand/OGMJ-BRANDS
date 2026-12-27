'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, Globe, Lock, Blocks } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listComponents,
  createComponent,
  updateComponent,
  deleteComponent,
  markComponentUsed,
  type SavedComponent,
} from '@/lib/services/components.service';

const TYPES = ['hero', 'pricing-table', 'feature-grid', 'testimonial', 'cta', 'footer', 'custom'];

export default function ComponentLibraryPage() {
  const { currentBusiness } = useBusinessContext();
  const [components, setComponents] = useState<SavedComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'custom', category: '', code: '', visibility: 'private' as 'private' | 'public' });

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const result = await listComponents(currentBusiness.id);
    if (result.success && result.data) setComponents(result.data);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    if (!currentBusiness || !form.name.trim()) {
      setError('Name is required');
      return;
    }
    setSaving(true);
    setError(null);
    const result = await createComponent({
      businessId: currentBusiness.id,
      name: form.name.trim(),
      type: form.type,
      category: form.category.trim() || undefined,
      code: form.code || undefined,
      visibility: form.visibility,
    });
    if (result.success) {
      setForm({ name: '', type: 'custom', category: '', code: '', visibility: 'private' });
      setShowForm(false);
      await load();
    } else {
      setError(result.error?.message || 'Failed to save component');
    }
    setSaving(false);
  }

  async function handleTogglePublish(component: SavedComponent) {
    setActionId(component.id);
    const nextStatus = component.status === 'published' ? 'draft' : 'published';
    const result = await updateComponent(component.id, { status: nextStatus });
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to update component');
    }
    setActionId(null);
  }

  async function handleUse(componentId: string) {
    setActionId(componentId);
    const result = await markComponentUsed(componentId);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to record usage');
    }
    setActionId(null);
  }

  async function handleDelete(componentId: string) {
    setActionId(componentId);
    const result = await deleteComponent(componentId);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to delete component');
    }
    setActionId(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/dashboard/builder" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00]/60 hover:text-[#C8FF00] transition">
            <ArrowLeft className="w-4 h-4" />
            Back to Website Builder
          </Link>
          <h1 className="text-4xl font-bold text-white mt-2">Component Library</h1>
          <p className="text-[#C8FF00]/70 mt-2">Save and reuse building blocks across your pages and sites</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-4 h-4" />
          New component
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg text-[#FF6B6B] text-sm">{error}</div>
      )}

      {showForm && (
        <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              className="rounded-lg bg-[#07070A] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <select
              className="rounded-lg bg-[#07070A] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              className="rounded-lg bg-[#07070A] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30"
              placeholder="Category (optional)"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            />
            <select
              className="rounded-lg bg-[#07070A] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white"
              value={form.visibility}
              onChange={(e) => setForm((f) => ({ ...f, visibility: e.target.value as 'private' | 'public' }))}
            >
              <option value="private">Private to this business</option>
              <option value="public">Public (shared across businesses)</option>
            </select>
          </div>
          <textarea
            className="w-full rounded-lg bg-[#07070A] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/30 font-mono"
            placeholder="Component markup / code (optional)"
            rows={4}
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
          />
          <button
            onClick={handleCreate}
            disabled={saving}
            className="rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] hover:bg-[#C8FF00]/90 disabled:opacity-50 transition"
          >
            {saving ? 'Saving...' : 'Save component'}
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-[#C8FF00]/70">Loading library...</p>
      ) : components.length === 0 ? (
        <div className="text-center py-16 text-[#F8F9FA]/40">
          <Blocks className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No saved components yet. Save your first reusable building block above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {components.map((component) => (
            <div key={component.id} className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-white">{component.name}</h3>
                  <p className="text-xs text-[#C8FF00]/50 mt-0.5">
                    {component.type}{component.category ? ` · ${component.category}` : ''}
                  </p>
                </div>
                {component.visibility === 'public' ? (
                  <Globe className="w-4 h-4 text-[#C8FF00]/60 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-[#F8F9FA]/30 shrink-0" />
                )}
              </div>
              <p className="text-xs text-[#F8F9FA]/40">Used {component.usageCount} time{component.usageCount === 1 ? '' : 's'}</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleUse(component.id)}
                  disabled={actionId === component.id}
                  className="flex-1 rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] hover:bg-[#C8FF00]/20 disabled:opacity-50 transition"
                >
                  Use
                </button>
                <button
                  onClick={() => handleTogglePublish(component)}
                  disabled={actionId === component.id}
                  className="flex-1 rounded-lg border border-[#F8F9FA]/15 px-3 py-1.5 text-xs font-medium text-[#F8F9FA]/70 hover:bg-[#F8F9FA]/5 disabled:opacity-50 transition"
                >
                  {component.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  onClick={() => handleDelete(component.id)}
                  disabled={actionId === component.id}
                  className="rounded-lg border border-red-500/20 bg-red-500/5 px-2.5 py-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
