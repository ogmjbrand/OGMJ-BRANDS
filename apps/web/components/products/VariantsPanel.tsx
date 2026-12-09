'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Plus, Trash2, Star, X, AlertCircle } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import {
  listProductVariants,
  createProductVariant,
  updateProductVariant,
  deleteProductVariant,
  type ProductVariant,
} from '@/lib/services/product-variants.service';

const EMPTY_FORM = {
  name: '',
  sku: '',
  optionKey: '',
  optionValue: '',
  price: '',
  stock_quantity: '0',
};

export function VariantsPanel({
  businessId,
  productId,
  productName,
  onClose,
}: {
  businessId: string;
  productId: string;
  productName: string;
  onClose: () => void;
}) {
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await listProductVariants(businessId, productId);
    if (result.success && result.data) {
      setVariants(result.data);
    } else {
      setError(result.error?.message || 'Failed to load variants');
    }
    setLoading(false);
  }, [businessId, productId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;

    setSaving(true);
    setError(null);
    const result = await createProductVariant(businessId, productId, {
      name: form.name.trim(),
      sku: form.sku.trim() || undefined,
      options: form.optionKey.trim() ? { [form.optionKey.trim()]: form.optionValue.trim() } : undefined,
      price: form.price ? Number(form.price) : undefined,
      stock_quantity: form.stock_quantity ? Number(form.stock_quantity) : 0,
      is_default: variants.length === 0,
    });
    setSaving(false);

    if (!result.success) {
      setError(result.error?.message || 'Failed to create variant');
      return;
    }
    setForm(EMPTY_FORM);
    load();
  }

  async function handleSetDefault(variantId: string) {
    setActioningId(variantId);
    const result = await updateProductVariant(businessId, variantId, { is_default: true });
    if (result.success) {
      setVariants((prev) => prev.map((v) => ({ ...v, is_default: v.id === variantId })));
    } else {
      alert(result.error?.message || 'Failed to set default variant');
    }
    setActioningId(null);
  }

  async function handleDelete(variantId: string, name: string) {
    if (!window.confirm(`Delete the "${name}" variant?`)) return;
    setActioningId(variantId);
    const result = await deleteProductVariant(businessId, variantId);
    if (result.success) {
      setVariants((prev) => prev.filter((v) => v.id !== variantId));
    } else {
      alert(result.error?.message || 'Failed to delete variant');
    }
    setActioningId(null);
  }

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-lg space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#C8FF00]" />
              Variants — {productName}
            </h2>
            <button onClick={onClose} className="text-[#F8F9FA]/40 hover:text-[#F8F9FA]/70 transition">
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="p-3 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#FF6B6B] shrink-0 mt-0.5" />
              <p className="text-[#FF6B6B] text-xs">{error}</p>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[#C8FF00]/60">Loading variants…</p>
          ) : variants.length === 0 ? (
            <p className="text-sm text-[#C8FF00]/40">No variants yet — add sizes, colors, or other options below.</p>
          ) : (
            <div className="space-y-2">
              {variants.map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#C8FF00]/10 bg-[#07070A] p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white flex items-center gap-1.5">
                      {v.name}
                      {v.is_default && <Star className="w-3 h-3 text-[#C8FF00] fill-[#C8FF00]" />}
                    </p>
                    <p className="text-xs text-[#C8FF00]/50">
                      {v.sku ? `SKU: ${v.sku} · ` : ''}
                      {v.price != null ? `$${Number(v.price).toFixed(2)} · ` : ''}
                      {v.stock_quantity} in stock
                      {Object.keys(v.options || {}).length > 0
                        ? ` · ${Object.entries(v.options)
                            .map(([k, val]) => `${k}: ${val}`)
                            .join(', ')}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!v.is_default && (
                      <button
                        onClick={() => handleSetDefault(v.id)}
                        disabled={actioningId === v.id}
                        className="text-[10px] font-medium text-[#C8FF00]/70 hover:text-[#C8FF00] transition disabled:opacity-50"
                      >
                        Set default
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(v.id, v.name)}
                      disabled={actioningId === v.id}
                      className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-2 border-t border-[#C8FF00]/10 pt-4">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Variant name (e.g. Large / Red)"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="col-span-2 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="text"
                placeholder="SKU (optional)"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Price (optional)"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="text"
                placeholder="Option name (e.g. Size)"
                value={form.optionKey}
                onChange={(e) => setForm((f) => ({ ...f, optionKey: e.target.value }))}
                className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="text"
                placeholder="Option value (e.g. Large)"
                value={form.optionValue}
                onChange={(e) => setForm((f) => ({ ...f, optionValue: e.target.value }))}
                className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="number"
                min={0}
                placeholder="Stock quantity"
                value={form.stock_quantity}
                onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value }))}
                className="col-span-2 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Adding…' : 'Add variant'}
            </button>
          </form>
        </div>
      </div>
    </Portal>
  );
}
