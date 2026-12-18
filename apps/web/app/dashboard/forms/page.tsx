'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, ClipboardList, AlertCircle, Trash2, Eye, EyeOff } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { listForms, createForm, deleteForm, updateForm } from '@/lib/services/forms';
import type { CrmForm } from '@/lib/types';

export default function FormsPage() {
  const { currentBusiness } = useBusinessContext();
  const [forms, setForms] = useState<CrmForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  async function loadForms() {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listForms(currentBusiness.id);
    if (result.success && result.data) {
      setForms(result.data);
    } else {
      setError(result.error?.message || 'Failed to load forms');
    }
    setLoading(false);
  }

  useEffect(() => {
    loadForms();
  }, [currentBusiness]);

  async function handleCreate() {
    if (!currentBusiness || !newName.trim() || creating) return;
    setCreating(true);
    const result = await createForm(currentBusiness.id, { name: newName.trim(), description: newDescription.trim() || undefined });
    setCreating(false);
    if (result.success) {
      setShowCreateModal(false);
      setNewName('');
      setNewDescription('');
      loadForms();
    } else {
      alert(result.error?.message || 'Failed to create form');
    }
  }

  async function handleToggleStatus(form: CrmForm) {
    if (!currentBusiness) return;
    const nextStatus = form.status === 'active' ? 'inactive' : 'active';
    const result = await updateForm(currentBusiness.id, form.id, { status: nextStatus });
    if (result.success) {
      setForms((prev) => prev.map((f) => (f.id === form.id ? { ...f, status: nextStatus } : f)));
    } else {
      alert(result.error?.message || 'Failed to update form');
    }
  }

  async function handleDelete(formId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this form? Its responses will be deleted too. This cannot be undone.')) return;
    const result = await deleteForm(currentBusiness.id, formId);
    if (result.success) {
      setForms((prev) => prev.filter((f) => f.id !== formId));
    } else {
      alert(result.error?.message || 'Failed to delete form');
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Forms</h1>
          <p className="text-[#C8FF00]/70 mt-2">Build lead-capture forms and review their responses</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Form
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
          <p className="text-[#FF6B6B] text-sm">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="text-center space-y-4">
            <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
            <p className="text-[#C8FF00]/70">Loading forms...</p>
          </div>
        </div>
      ) : forms.length === 0 ? (
        <div className="bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl p-12 text-center">
          <ClipboardList className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">No forms yet</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Create your first form
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {forms.map((form) => (
            <div key={form.id} className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-6 transition hover:border-[#C8FF00]/30">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/dashboard/forms/${form.id}`} className="min-w-0 flex-1">
                  <h3 className="font-semibold text-white truncate hover:text-[#C8FF00] transition">{form.name}</h3>
                  {form.description ? <p className="mt-1 text-sm text-[#C8FF00]/50 line-clamp-2">{form.description}</p> : null}
                </Link>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    form.status === 'active'
                      ? 'bg-green-500/20 text-green-400'
                      : form.status === 'archived'
                      ? 'bg-gray-500/20 text-gray-400'
                      : 'bg-[#C8FF00]/20 text-[#C8FF00]'
                  }`}
                >
                  {form.status}
                </span>
              </div>
              <p className="mt-4 text-sm text-[#C8FF00]/70">
                {form.fields.length} field{form.fields.length === 1 ? '' : 's'} · {form.submissions} submission{form.submissions === 1 ? '' : 's'}
              </p>
              <div className="mt-5 flex gap-2">
                <Link
                  href={`/dashboard/forms/${form.id}`}
                  className="flex-1 rounded-lg bg-[#C8FF00] px-3 py-2 text-center text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
                >
                  Edit
                </Link>
                <button
                  onClick={() => handleToggleStatus(form)}
                  title={form.status === 'active' ? 'Deactivate' : 'Activate'}
                  className="rounded-lg border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 transition hover:bg-[#C8FF00]/10"
                >
                  {form.status === 'active' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => handleDelete(form.id)}
                  title="Delete"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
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
            <h2 className="mb-4 text-xl font-bold text-white">New form</h2>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Form name (e.g. Contact us)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <textarea
                placeholder="Description (optional)"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
              />
            </div>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setNewName('');
                  setNewDescription('');
                }}
                className="flex-1 rounded-lg border border-[#C8FF00]/20 px-4 py-2 text-white transition hover:bg-[#C8FF00]/10"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newName.trim() || creating}
                className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
              >
                {creating ? 'Creating…' : 'Create'}
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}
    </div>
  );
}
