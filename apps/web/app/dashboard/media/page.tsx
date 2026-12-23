'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Image as ImageIcon, Plus, Trash2, Pencil, Loader2, FolderOpen } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { listMedia, addMediaByUrl, updateMedia, deleteMedia, type MediaItem } from '@/lib/services/media.service';

function isImage(item: MediaItem): boolean {
  return (item.mime_type || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(item.file_url);
}

export default function MediaLibraryPage() {
  const { currentBusiness } = useBusinessContext();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState('');
  const [search, setSearch] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({ name: '', fileUrl: '', folder: 'general', altText: '' });
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', folder: '', altText: '' });

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listMedia(currentBusiness.id, { folder: folderFilter || undefined, search: search || undefined });
    if (result.success && result.data) {
      setItems(result.data);
    } else {
      setError(result.error?.message || 'Failed to load media');
    }
    setLoading(false);
  }, [currentBusiness, folderFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const folders = Array.from(new Set(items.map((i) => i.folder).filter(Boolean))) as string[];

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim() || !form.fileUrl.trim()) return;
    setSaving(true);
    setError(null);
    const result = await addMediaByUrl(currentBusiness.id, {
      name: form.name.trim(),
      fileUrl: form.fileUrl.trim(),
      folder: form.folder.trim() || 'general',
      altText: form.altText.trim() || undefined,
    });
    if (result.success) {
      setShowAddModal(false);
      setForm({ name: '', fileUrl: '', folder: 'general', altText: '' });
      await load();
    } else {
      setError(result.error?.message || 'Failed to add media');
    }
    setSaving(false);
  }

  function startEdit(item: MediaItem) {
    setEditingId(item.id);
    setEditForm({ name: item.name, folder: item.folder || 'general', altText: item.alt_text || '' });
  }

  async function handleSaveEdit() {
    if (!currentBusiness || !editingId) return;
    const result = await updateMedia(currentBusiness.id, editingId, {
      name: editForm.name.trim() || undefined,
      folder: editForm.folder.trim() || undefined,
      altText: editForm.altText,
    });
    if (result.success) {
      setEditingId(null);
      await load();
    } else {
      setError(result.error?.message || 'Failed to update media');
    }
  }

  async function handleDelete(id: string) {
    if (!currentBusiness) return;
    if (!confirm('Remove this item from the media library?')) return;
    const result = await deleteMedia(currentBusiness.id, id);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to delete media');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Media Library</h1>
          <p className="mt-1 text-sm text-[#F8F9FA]/60">
            A shared catalog of asset links for this business — register a URL with a name, folder and alt text.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-crimson px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          <Plus className="h-4 w-4" />
          Add by URL
        </button>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
        />
        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white focus:border-gold/40 focus:outline-hidden"
        >
          <option value="">All folders</option>
          {folders.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#F8F9FA]/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[1.75rem] border border-white/10 bg-obsidian-soft/90 p-10 text-center">
          <ImageIcon className="mx-auto h-8 w-8 text-[#F8F9FA]/30" />
          <p className="mt-3 text-sm text-[#F8F9FA]/50">No media yet. Add an asset by URL to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-obsidian-soft/90">
              <div className="flex h-32 items-center justify-center bg-obsidian-panel">
                {isImage(item) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.file_url} alt={item.alt_text || item.name} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-8 w-8 text-[#F8F9FA]/30" />
                )}
              </div>
              <div className="p-3">
                {editingId === item.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-obsidian-panel px-2 py-1 text-xs text-white focus:border-gold/40 focus:outline-hidden"
                    />
                    <input
                      type="text"
                      placeholder="Folder"
                      value={editForm.folder}
                      onChange={(e) => setEditForm((f) => ({ ...f, folder: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-obsidian-panel px-2 py-1 text-xs text-white focus:border-gold/40 focus:outline-hidden"
                    />
                    <input
                      type="text"
                      placeholder="Alt text"
                      value={editForm.altText}
                      onChange={(e) => setEditForm((f) => ({ ...f, altText: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-obsidian-panel px-2 py-1 text-xs text-white focus:border-gold/40 focus:outline-hidden"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="flex-1 rounded-lg bg-crimson py-1 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex-1 rounded-lg border border-white/10 py-1 text-xs text-[#F8F9FA]/70"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="truncate text-sm font-medium text-white" title={item.name}>
                      {item.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#F8F9FA]/40">
                      <FolderOpen className="h-3 w-3" />
                      {item.folder || 'general'}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-[#F8F9FA]/70 transition hover:bg-white/5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-[1.75rem] border border-white/10 bg-obsidian-soft p-6">
            <h2 className="text-lg font-semibold text-white">Add media by URL</h2>
            <form onSubmit={handleAdd} className="mt-4 space-y-3">
              <input
                type="text"
                required
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
              />
              <input
                type="url"
                required
                placeholder="https://… file URL"
                value={form.fileUrl}
                onChange={(e) => setForm((f) => ({ ...f, fileUrl: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
              />
              <input
                type="text"
                placeholder="Folder (default: general)"
                value={form.folder}
                onChange={(e) => setForm((f) => ({ ...f, folder: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
              />
              <input
                type="text"
                placeholder="Alt text (optional)"
                value={form.altText}
                onChange={(e) => setForm((f) => ({ ...f, altText: e.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
              />
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-2xl bg-crimson py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
                >
                  {saving ? 'Adding…' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 rounded-2xl border border-white/10 py-2.5 text-sm font-medium text-[#F8F9FA]/70 transition hover:bg-white/5"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
