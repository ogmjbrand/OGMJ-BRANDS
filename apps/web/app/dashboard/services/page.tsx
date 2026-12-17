'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Wrench, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listServices,
  createService,
  updateService,
  deleteService,
  type Service,
  type ServicePriceType,
} from '@/lib/services/services-catalog.service';

const EMPTY_FORM = {
  name: '',
  description: '',
  category: '',
  price: '',
  currency: 'NGN',
  price_type: 'fixed' as ServicePriceType,
};

function formatPrice(service: Service): string {
  if (service.price_type === 'custom' || service.price == null) return 'Custom quote';
  const amount = `${service.currency} ${service.price.toLocaleString()}`;
  return service.price_type === 'hourly' ? `${amount} / hr` : amount;
}

export default function ServicesPage() {
  const { currentBusiness } = useBusinessContext();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listServices(currentBusiness.id, { includeInactive: true });
    if (result.success && result.data) {
      setServices(result.data);
    } else {
      setError(result.error?.message || 'Failed to load services');
    }
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEditModal(service: Service) {
    setEditingId(service.id);
    setForm({
      name: service.name,
      description: service.description || '',
      category: service.category || '',
      price: service.price != null ? String(service.price) : '',
      currency: service.currency,
      price_type: service.price_type,
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim()) return;

    setSaving(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      category: form.category.trim() || undefined,
      price: form.price_type === 'custom' ? null : form.price ? parseFloat(form.price) : null,
      currency: form.currency,
      price_type: form.price_type,
    };

    const result = editingId
      ? await updateService(currentBusiness.id, editingId, payload)
      : await createService(currentBusiness.id, payload);

    setSaving(false);
    if (!result.success) {
      setError(result.error?.message || 'Failed to save service');
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  }

  async function handleToggleActive(service: Service) {
    if (!currentBusiness) return;
    setActioningId(service.id);
    const result = await updateService(currentBusiness.id, service.id, { is_active: !service.is_active });
    if (result.success && result.data) {
      setServices((prev) => prev.map((s) => (s.id === service.id ? (result.data as Service) : s)));
    }
    setActioningId(null);
  }

  async function handleDelete(serviceId: string, name: string) {
    if (!currentBusiness) return;
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setActioningId(serviceId);
    const result = await deleteService(currentBusiness.id, serviceId);
    if (result.success) {
      setServices((prev) => prev.filter((s) => s.id !== serviceId));
    } else {
      alert(result.error?.message || 'Failed to delete service');
    }
    setActioningId(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Services</h1>
          <p className="text-[#C8FF00]/70 mt-2">The catalog of services you offer clients</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Service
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
            <p className="text-[#C8FF00]/70">Loading services...</p>
          </div>
        </div>
      ) : services.length === 0 ? (
        <div className="p-12 text-center bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl">
          <Wrench className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">No services yet</p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Add your first service
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {services.map((service) => (
            <div
              key={service.id}
              className="p-4 bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl hover:border-[#C8FF00]/30 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    onClick={() => openEditModal(service)}
                    className="text-left font-semibold text-white hover:text-[#C8FF00] transition"
                  >
                    {service.name}
                  </button>
                  {service.category ? <p className="text-xs text-[#C8FF00]/50 mt-0.5">{service.category}</p> : null}
                </div>
                <button
                  onClick={() => handleDelete(service.id, service.name)}
                  disabled={actioningId === service.id}
                  className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {service.description ? (
                <p className="mt-2 text-sm text-[#C8FF00]/60 line-clamp-2">{service.description}</p>
              ) : null}
              <p className="mt-3 text-lg font-semibold text-[#C8FF00]">{formatPrice(service)}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#C8FF00]/10 pt-3">
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded ${
                    service.is_active ? 'bg-[#C8FF00]/20 text-[#C8FF00]' : 'bg-gray-500/20 text-gray-400'
                  }`}
                >
                  {service.is_active ? 'Active' : 'Paused'}
                </span>
                <button
                  onClick={() => handleToggleActive(service)}
                  disabled={actioningId === service.id}
                  className="text-[#F8F9FA]/60 hover:text-[#C8FF00] transition disabled:opacity-50"
                  title={service.is_active ? 'Deactivate' : 'Activate'}
                >
                  {service.is_active ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Wrench className="w-5 h-5 text-[#C8FF00]" />
                {editingId ? 'Edit service' : 'New service'}
              </h2>
              <form onSubmit={handleSave} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Service name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <textarea
                  placeholder="Description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <input
                  type="text"
                  placeholder="Category (optional)"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1">
                    <label className="mb-1 block text-xs text-[#C8FF00]/70">Pricing</label>
                    <select
                      value={form.price_type}
                      onChange={(e) => setForm((f) => ({ ...f, price_type: e.target.value as ServicePriceType }))}
                      className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    >
                      <option value="fixed">Fixed</option>
                      <option value="hourly">Hourly</option>
                      <option value="custom">Custom quote</option>
                    </select>
                  </div>
                  {form.price_type !== 'custom' ? (
                    <>
                      <div className="col-span-1">
                        <label className="mb-1 block text-xs text-[#C8FF00]/70">Currency</label>
                        <input
                          type="text"
                          value={form.currency}
                          onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value.toUpperCase() }))}
                          className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                        />
                      </div>
                      <div className="col-span-1">
                        <label className="mb-1 block text-xs text-[#C8FF00]/70">Price</label>
                        <input
                          type="number"
                          value={form.price}
                          onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                          className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                        />
                      </div>
                    </>
                  ) : null}
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingId(null);
                    }}
                    className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
