'use client';

import { useEffect, useState } from 'react';
import { X, History, RotateCcw, Loader2 } from 'lucide-react';
import { listPageVersions, restorePageVersion, type PageVersion } from '@/lib/services/builder.service';
import { Portal } from '@/components/ui/portal';

interface VersionHistoryDrawerProps {
  pageId: string;
  onClose: () => void;
  onRestored: () => void;
}

export function VersionHistoryDrawer({ pageId, onClose, onRestored }: VersionHistoryDrawerProps) {
  const [versions, setVersions] = useState<PageVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPageVersions(pageId).then((result) => {
      if (cancelled) return;
      if (result.success && result.data) {
        setVersions(result.data);
      } else {
        setError(result.error?.message ?? 'Failed to load version history');
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  async function handleRestore(versionId: string) {
    if (!confirm('Restore this version? The page will reload with its content, SEO and settings.')) return;
    setRestoringId(versionId);
    setError(null);
    try {
      const result = await restorePageVersion(pageId, versionId);
      if (result.success) {
        onRestored();
        onClose();
      } else {
        setError(result.error?.message ?? 'Failed to restore version');
      }
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
        <div className="h-full w-full space-y-4 overflow-y-auto bg-[#101010] p-5 text-sm text-[#E5E5E5] sm:w-96" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#D4AF37]">
              <History className="h-4 w-4" /> Version history
            </h2>
            <button onClick={onClose} className="text-[#9a9a9a] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && <p className="rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/10 p-2 text-xs text-[#f09a9a]">{error}</p>}

          {loading ? (
            <div className="flex items-center justify-center py-8 text-[#9a9a9a]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : versions.length === 0 ? (
            <p className="text-xs text-[#6b6b6b]">No published versions yet. Publishing this page snapshots it here.</p>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div key={v.id} className="rounded-md border border-[#D4AF37]/15 bg-[#0d0d0d] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F0F0F0]">
                        v{v.version} &middot; {v.title || 'Untitled'}
                      </p>
                      <p className="truncate text-[11px] text-[#6b6b6b]">
                        {new Date(v.published_at).toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => handleRestore(v.id)}
                      disabled={restoringId === v.id}
                      title="Restore this version"
                      className="flex shrink-0 items-center gap-1 rounded-md border border-[#D4AF37]/20 px-2 py-1 text-[11px] text-[#D4AF37] transition hover:bg-[#D4AF37]/10 disabled:opacity-50"
                    >
                      {restoringId === v.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}
