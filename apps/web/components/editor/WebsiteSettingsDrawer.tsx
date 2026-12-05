'use client';

/**
 * Site-wide settings (name/description/favicon/SEO) -- there was previously
 * no editor UI for these at all, even though `GET`/`PUT
 * /api/builder/sites/[id]` already fully support them (see
 * document-editor.service.ts's loadWebsiteSettings/saveWebsiteSettings).
 * Deliberately mirrors SettingsDrawer.tsx's shape (same layout, same
 * save/error pattern) since that's the per-PAGE equivalent of this
 * per-SITE drawer.
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { saveWebsiteSettings, type EditableWebsiteSettings } from '@/lib/services/document-editor.service';
import { Portal } from '@/components/ui/portal';

interface WebsiteSettingsDrawerProps {
  websiteId: string;
  initial: EditableWebsiteSettings;
  onClose: () => void;
  onSaved: (next: EditableWebsiteSettings) => void;
}

export function WebsiteSettingsDrawer({ websiteId, initial, onClose, onSaved }: WebsiteSettingsDrawerProps) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [faviconUrl, setFaviconUrl] = useState(initial.faviconUrl);
  const [seoTitle, setSeoTitle] = useState(initial.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initial.seoDescription);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    const next: EditableWebsiteSettings = { name, description, faviconUrl, seoTitle, seoDescription };
    try {
      await saveWebsiteSettings(websiteId, next);
      onSaved(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save website settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    // Portaled: see SettingsDrawer.tsx's identical doc comment -- this
    // drawer has the exact same `fixed`-positioned-under-an-animated-
    // ancestor problem on the Visual Editor route.
    <Portal>
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div className="h-full w-full space-y-4 overflow-y-auto bg-[#101010] p-5 text-sm text-[#E5E5E5] sm:w-96" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#D4AF37]">Website settings</h2>
          <button onClick={onClose} className="text-[#9a9a9a] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && <p className="rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/10 p-2 text-xs text-[#f09a9a]">{error}</p>}

        <label className="block space-y-1">
          <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">Site name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm outline-none focus:border-[#D4AF37]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm outline-none focus:border-[#D4AF37]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">Favicon URL</span>
          <input
            value={faviconUrl}
            onChange={(e) => setFaviconUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm outline-none focus:border-[#D4AF37]"
          />
        </label>

        <div className="border-t border-white/5 pt-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#D4AF37]/80">SEO</h3>
          <label className="mb-3 block space-y-1">
            <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">Default SEO title</span>
            <input
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm outline-none focus:border-[#D4AF37]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">Default SEO description</span>
            <textarea
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm outline-none focus:border-[#D4AF37]"
            />
          </label>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || !name.trim()}
          className="w-full rounded-md bg-[#D4AF37] py-2 text-xs font-semibold text-[#1a1a1a] transition hover:bg-[#c7a233] disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save settings'}
        </button>
      </div>
    </div>
    </Portal>
  );
}
