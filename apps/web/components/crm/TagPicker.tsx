'use client';

import React, { useState } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import type { CrmTag } from '@/lib/types';

const TAG_COLOR_PALETTE = [
  '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#84cc16',
];

function randomTagColor(): string {
  return TAG_COLOR_PALETTE[Math.floor(Math.random() * TAG_COLOR_PALETTE.length)];
}

interface TagPickerProps {
  availableTags: CrmTag[];
  selectedTagIds: string[];
  onChange: (tagIds: string[]) => void;
  onCreateTag: (input: { name: string; color: string }) => Promise<CrmTag | null>;
  onDeleteTag?: (tagId: string) => void;
}

export function TagPicker({ availableTags, selectedTagIds, onChange, onCreateTag, onDeleteTag }: TagPickerProps) {
  const [open, setOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [creating, setCreating] = useState(false);

  const selectedTags = availableTags.filter((t) => selectedTagIds.includes(t.id));

  function toggleTag(tagId: string) {
    if (selectedTagIds.includes(tagId)) {
      onChange(selectedTagIds.filter((id) => id !== tagId));
    } else {
      onChange([...selectedTagIds, tagId]);
    }
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    if (!name || creating) return;
    setCreating(true);
    const tag = await onCreateTag({ name, color: randomTagColor() });
    setCreating(false);
    setNewTagName('');
    if (tag) onChange([...selectedTagIds, tag.id]);
  }

  return (
    <div className="relative inline-flex flex-wrap items-center gap-1.5">
      {selectedTags.map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
          style={{ backgroundColor: `${tag.color}26`, color: tag.color }}
        >
          {tag.name}
          <button
            type="button"
            onClick={() => toggleTag(tag.id)}
            className="opacity-60 hover:opacity-100"
            aria-label={`Remove ${tag.name} tag`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center justify-center rounded-full p-1 text-[#C8FF00]/50 hover:text-[#C8FF00] hover:bg-[#C8FF00]/10 transition"
        aria-label="Add tag"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      {open && (
        <>
          <Portal>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          </Portal>
          <div className="absolute left-0 top-6 z-20 w-56 rounded-lg border border-[#C8FF00]/20 bg-[#0E1116] p-2 shadow-xl">
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {availableTags.length === 0 ? (
                <p className="px-2 py-1 text-xs text-[#C8FF00]/50">No tags yet</p>
              ) : (
                availableTags.map((tag) => (
                  <div key={tag.id} className="group flex items-center">
                    <button
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className="flex flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-white hover:bg-[#C8FF00]/10 transition"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="flex-1 truncate">{tag.name}</span>
                      {selectedTagIds.includes(tag.id) && <span className="text-[#C8FF00]">✓</span>}
                    </button>
                    {onDeleteTag && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete the "${tag.name}" tag? This removes it everywhere it's used.`)) {
                            onDeleteTag(tag.id);
                          }
                        }}
                        className="shrink-0 p-1.5 text-[#C8FF00]/0 hover:text-red-400 group-hover:text-[#C8FF00]/40 transition"
                        aria-label={`Delete ${tag.name} tag`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="mt-2 flex items-center gap-1 border-t border-[#C8FF00]/10 pt-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateTag();
                  }
                }}
                placeholder="New tag name"
                className="w-full rounded-md border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1 text-xs text-white placeholder-[#C8FF00]/30 focus:outline-hidden focus:border-[#C8FF00]/60"
              />
              <button
                type="button"
                onClick={handleCreateTag}
                disabled={!newTagName.trim() || creating}
                className="shrink-0 rounded-md bg-[#C8FF00]/20 px-2 py-1 text-xs font-medium text-[#C8FF00] hover:bg-[#C8FF00]/30 transition disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
