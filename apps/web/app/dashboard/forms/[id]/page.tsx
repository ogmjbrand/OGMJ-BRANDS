'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, ArrowUp, ArrowDown, AlertCircle, UserPlus } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  getForm,
  updateForm,
  listFormResponses,
  convertResponseToContact,
  emptyFormField,
} from '@/lib/services/forms';
import type { CrmForm, CrmFormResponse, FormField, FormFieldType } from '@/lib/types';

const FIELD_TYPES: { value: FormFieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'textarea', label: 'Long text' },
  { value: 'select', label: 'Dropdown' },
];

export default function FormBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const formId = params.id as string;
  const { currentBusiness } = useBusinessContext();

  const [form, setForm] = useState<CrmForm | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [redirectUrl, setRedirectUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [responses, setResponses] = useState<CrmFormResponse[]>([]);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  async function load() {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [formResult, responsesResult] = await Promise.all([
      getForm(currentBusiness.id, formId),
      listFormResponses(currentBusiness.id, formId, { page: 1, pageSize: 50 }),
    ]);

    if (formResult.success && formResult.data) {
      setForm(formResult.data);
      setFields(formResult.data.fields || []);
      setRedirectUrl(formResult.data.redirect_url || '');
    } else {
      setError(formResult.error?.message || 'Form not found');
    }

    if (responsesResult.success && responsesResult.data) {
      setResponses(responsesResult.data.items);
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [currentBusiness, formId]);

  function addField() {
    setFields((prev) => [...prev, emptyFormField()]);
  }

  function updateField(index: number, updates: Partial<FormField>) {
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...updates } : f)));
  }

  function removeField(index: number) {
    setFields((prev) => prev.filter((_, i) => i !== index));
  }

  function moveField(index: number, direction: -1 | 1) {
    setFields((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handleSave() {
    if (!currentBusiness || !form) return;
    setSaving(true);
    const result = await updateForm(currentBusiness.id, form.id, {
      fields,
      redirect_url: redirectUrl.trim() || undefined,
    });
    setSaving(false);
    if (result.success && result.data) {
      setForm(result.data);
    } else {
      alert(result.error?.message || 'Failed to save form');
    }
  }

  async function handleConvert(response: CrmFormResponse) {
    if (!currentBusiness || convertingId) return;
    setConvertingId(response.id);
    const result = await convertResponseToContact(currentBusiness.id, response);
    setConvertingId(null);
    if (result.success) {
      alert(`Created contact: ${result.data?.first_name || result.data?.email || 'new contact'}`);
    } else {
      alert(result.error?.message || 'Failed to convert this response to a contact');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
        <p className="text-[#FF6B6B] text-sm">{error || 'Form not found'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push('/dashboard/forms')}
          className="rounded-lg p-2 text-[#C8FF00]/60 hover:text-[#C8FF00] hover:bg-[#C8FF00]/10 transition"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-white">{form.name}</h1>
          <p className="text-[#C8FF00]/70 mt-1 text-sm">{form.submissions} submission{form.submissions === 1 ? '' : 's'} so far</p>
        </div>
      </div>

      <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Fields</h2>
          <button
            onClick={addField}
            className="flex items-center gap-1.5 rounded-lg bg-[#C8FF00]/10 px-3 py-1.5 text-sm font-medium text-[#C8FF00] hover:bg-[#C8FF00]/20 transition"
          >
            <Plus className="h-4 w-4" /> Add field
          </button>
        </div>

        {fields.length === 0 ? (
          <p className="text-sm text-[#C8FF00]/50">No fields yet. Add one to get started.</p>
        ) : (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-3 rounded-lg border border-[#C8FF00]/10 bg-[#07070A] p-3">
                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => moveField(index, -1)}
                    disabled={index === 0}
                    className="rounded p-0.5 text-[#C8FF00]/40 hover:text-[#C8FF00] disabled:opacity-30 transition"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => moveField(index, 1)}
                    disabled={index === fields.length - 1}
                    className="rounded p-0.5 text-[#C8FF00]/40 hover:text-[#C8FF00] disabled:opacity-30 transition"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex-1 grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
                  <input
                    type="text"
                    placeholder="Field label"
                    value={field.label}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    className="rounded-lg border border-[#C8FF00]/20 bg-[#0E1116] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                  />
                  <select
                    value={field.type}
                    onChange={(e) => updateField(index, { type: e.target.value as FormFieldType })}
                    className="rounded-lg border border-[#C8FF00]/20 bg-[#0E1116] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 whitespace-nowrap px-2 text-xs text-[#C8FF00]/70">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) => updateField(index, { required: e.target.checked })}
                      className="accent-[#C8FF00]"
                    />
                    Required
                  </label>
                </div>
                <button
                  onClick={() => removeField(index)}
                  className="rounded-lg p-2 text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2">
          <label className="block text-xs font-medium text-[#C8FF00]/60 mb-1">Redirect URL after submission (optional)</label>
          <input
            type="text"
            placeholder="https://example.com/thank-you"
            value={redirectUrl}
            onChange={(e) => setRedirectUrl(e.target.value)}
            className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] overflow-hidden">
        <div className="p-6 pb-0">
          <h2 className="text-lg font-semibold text-white">Responses</h2>
        </div>
        {responses.length === 0 ? (
          <p className="p-6 text-sm text-[#C8FF00]/50">No responses yet.</p>
        ) : (
          <div className="divide-y divide-[#C8FF00]/10">
            {responses.map((response) => (
              <div key={response.id} className="p-6 flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  {Object.entries(response.data || {}).map(([key, value]) => (
                    <p key={key} className="text-sm text-[#F8F9FA]/80 truncate">
                      <span className="text-[#C8FF00]/50">{key}:</span> {String(value)}
                    </p>
                  ))}
                  <p className="text-xs text-[#C8FF00]/40 mt-2">{new Date(response.created_at).toLocaleString()}</p>
                </div>
                <button
                  onClick={() => handleConvert(response)}
                  disabled={convertingId === response.id}
                  className="shrink-0 flex items-center gap-1.5 rounded-lg border border-[#C8FF00]/20 px-3 py-1.5 text-xs font-medium text-[#C8FF00] hover:bg-[#C8FF00]/10 transition disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {convertingId === response.id ? 'Converting…' : 'Convert to contact'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
