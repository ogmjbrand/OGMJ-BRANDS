'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pin, PinOff, Trash2, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import {
  listCrmNotes,
  createCrmNote,
  updateCrmNotePinned,
  deleteCrmNote,
  type CrmNote,
} from '@/lib/services/crm-notes.service';

interface NotesPanelProps {
  businessId: string;
  title: string;
  target: { contactId?: string; dealId?: string };
  onClose: () => void;
}

export function NotesPanel({ businessId, title, target, onClose }: NotesPanelProps) {
  const [notes, setNotes] = useState<CrmNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await listCrmNotes(businessId, target);
    if (result.success && result.data) setNotes(result.data);
    else setError(result.error?.message || 'Failed to load notes');
    setLoading(false);
  }, [businessId, target.contactId, target.dealId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    const result = await createCrmNote(businessId, target, content.trim());
    if (result.success) {
      setContent('');
      load();
    } else {
      setError(result.error?.message || 'Failed to add note');
    }
    setSaving(false);
  }

  async function handleTogglePin(note: CrmNote) {
    const result = await updateCrmNotePinned(businessId, note.id, !note.pinned);
    if (result.success) load();
  }

  async function handleDelete(noteId: string) {
    if (!confirm('Delete this note?')) return;
    const result = await deleteCrmNote(businessId, noteId);
    if (result.success) setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
        <div
          className="w-full max-w-md max-h-[80vh] flex flex-col rounded-2xl border border-white/10 bg-obsidian-soft p-5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Notes — {title}</h3>
            <button type="button" onClick={onClose} className="text-[#F8F9FA]/50 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleAdd} className="mb-3 space-y-2">
            <textarea
              rows={3}
              placeholder="Add a note…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={saving || !content.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-crimson px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Add note'}
            </button>
            {error ? <p className="text-xs text-red-400">{error}</p> : null}
          </form>

          <div className="flex-1 space-y-2 overflow-y-auto">
            {loading ? (
              <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
            ) : notes.length === 0 ? (
              <p className="text-sm text-[#F8F9FA]/50">No notes yet.</p>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="rounded-xl bg-obsidian-panel px-3 py-2">
                  <p className="whitespace-pre-wrap text-sm text-white">{note.content}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#F8F9FA]/40">
                      {new Date(note.created_at).toLocaleString()}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note)}
                        title={note.pinned ? 'Unpin' : 'Pin'}
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border border-white/10 transition hover:bg-white/10 ${
                          note.pinned ? 'text-gold' : 'text-[#F8F9FA]/50'
                        }`}
                      >
                        {note.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(note.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}
