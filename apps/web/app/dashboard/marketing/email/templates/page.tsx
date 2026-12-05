'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText, Plus, Copy, Trash2, Pencil, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listEmailTemplates,
  createEmailTemplate,
  updateEmailTemplate,
  duplicateEmailTemplate,
  deleteEmailTemplate,
  type EmailTemplate,
} from '@/lib/services/email-templates.service';

const EMPTY_FORM = { name: '', subject: '', htmlBody: '', previewText: '', category: 'marketing' };

export default function EmailTemplatesPage() {
  const { currentBusiness } = useBusinessContext();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<EmailTemplate | 'new' | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listEmailTemplates(currentBusiness.id);
    if (result.success && result.data) setTemplates(result.data);
    else setError(result.error?.message || 'Failed to load templates');
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(template?: EmailTemplate) {
    if (template) {
      setEditing(template);
      setForm({
        name: template.name,
        subject: template.subject,
        htmlBody: template.html_body,
        previewText: template.preview_text || '',
        category: template.category,
      });
    } else {
      setEditing('new');
      setForm(EMPTY_FORM);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim() || !form.subject.trim() || !form.htmlBody.trim()) return;
    setSaving(true);
    setError(null);

    const result =
      editing && editing !== 'new'
        ? await updateEmailTemplate(currentBusiness.id, editing.id, {
            name: form.name,
            subject: form.subject,
            html_body: form.htmlBody,
            preview_text: form.previewText || undefined,
            category: form.category,
          })
        : await createEmailTemplate(currentBusiness.id, {
            name: form.name,
            subject: form.subject,
            htmlBody: form.htmlBody,
            previewText: form.previewText || undefined,
            category: form.category,
          });

    if (result.success) {
      setEditing(null);
      load();
    } else {
      setError(result.error?.message || 'Failed to save template');
    }
    setSaving(false);
  }

  async function handleDuplicate(template: EmailTemplate) {
    if (!currentBusiness) return;
    const result = await duplicateEmailTemplate(currentBusiness.id, template);
    if (result.success) load();
    else alert(result.error?.message || 'Failed to duplicate template');
  }

  async function handleDelete(templateId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this template?')) return;
    const result = await deleteEmailTemplate(currentBusiness.id, templateId);
    if (result.success) setTemplates((prev) => prev.filter((t) => t.id !== templateId));
    else alert(result.error?.message || 'Failed to delete template');
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/marketing/email" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Email Marketing
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">Email Templates</h1>
            <p className="mt-1 text-sm text-[#F8F9FA]/60">Reusable subject lines and bodies to start a campaign from.</p>
          </div>
          <button
            type="button"
            onClick={() => startEdit()}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00]"
          >
            <Plus className="h-4 w-4" />
            New template
          </button>
        </div>
      </div>

      <SectionPanel title="Your templates" subtitle={loading ? undefined : `${templates.length} template${templates.length === 1 ? '' : 's'}`}>
        {error ? <p className="mb-2 text-xs text-red-400">{error}</p> : null}
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : templates.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No templates yet. Create one to reuse across campaigns.</p>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8FF00]/10 text-[#C8FF00]">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{t.name}</p>
                    <p className="truncate text-xs text-[#F8F9FA]/50">
                      {t.subject} · {t.category}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(t)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-[#F8F9FA]/60 transition hover:bg-white/10"
                    title="Duplicate"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-[#F8F9FA]/60 transition hover:bg-white/10"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>

      {editing ? (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setEditing(null)}>
            <div
              className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0E1116] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">{editing === 'new' ? 'New template' : 'Edit template'}</h3>
                <button type="button" onClick={() => setEditing(null)} className="text-[#F8F9FA]/50 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSave} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Template name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <input
                  type="text"
                  required
                  placeholder="Subject line"
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <input
                  type="text"
                  placeholder="Preview text (optional)"
                  value={form.previewText}
                  onChange={(e) => setForm((f) => ({ ...f, previewText: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <textarea
                  required
                  rows={6}
                  placeholder="Email body"
                  value={form.htmlBody}
                  onChange={(e) => setForm((f) => ({ ...f, htmlBody: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                >
                  <option value="marketing">Marketing</option>
                  <option value="transactional">Transactional</option>
                  <option value="newsletter">Newsletter</option>
                  <option value="announcement">Announcement</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save template'}
                </button>
              </form>
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}
