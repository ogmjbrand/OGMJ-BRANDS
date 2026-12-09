'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Star, Tag, Trash2, Globe, EyeOff, Bookmark } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listAIContent,
  updateAIContent,
  deleteAIContent,
  type AIContentItem,
} from '@/lib/services/ai-content.service';

const TOOL_LABELS: Record<string, string> = {
  ceo: 'CEO Agent',
  strategist: 'Brand Strategist',
  marketing: 'Marketing Agent',
  content: 'Content Agent',
  compliance: 'Compliance Agent',
};

export default function AIContentLibraryPage() {
  const { currentBusiness } = useBusinessContext();
  const [items, setItems] = useState<AIContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toolFilter, setToolFilter] = useState<string>('');
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    setError(null);
    const res = await listAIContent(currentBusiness.id, {
      savedOnly: true,
      tool: toolFilter || undefined,
    });
    if (res.success) {
      setItems(res.data ?? []);
    } else {
      setError(res.error?.message ?? 'Failed to load your content library');
    }
    setLoading(false);
  }, [currentBusiness, toolFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRate(item: AIContentItem, rating: number) {
    if (!currentBusiness) return;
    setActioningId(item.id);
    const nextRating = item.rating === rating ? null : rating;
    const res = await updateAIContent(currentBusiness.id, item.id, { rating: nextRating });
    if (res.success && res.data) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? (res.data as AIContentItem) : i)));
    }
    setActioningId(null);
  }

  async function handleTogglePublish(item: AIContentItem) {
    if (!currentBusiness) return;
    setActioningId(item.id);
    const res = await updateAIContent(currentBusiness.id, item.id, { is_published: !item.is_published });
    if (res.success && res.data) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? (res.data as AIContentItem) : i)));
    }
    setActioningId(null);
  }

  async function handleDelete(item: AIContentItem) {
    if (!currentBusiness) return;
    if (!confirm('Delete this saved item? This cannot be undone.')) return;
    setActioningId(item.id);
    const res = await deleteAIContent(currentBusiness.id, item.id);
    if (res.success) {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    }
    setActioningId(null);
  }

  const tools = Array.from(new Set(items.map((i) => i.tool)));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/ai"
          className="inline-flex items-center gap-2 text-sm text-[#C8FF00]/70 hover:text-[#C8FF00]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Empire AI
        </Link>
        <h1 className="mt-3 text-3xl font-semibold text-white">Content library</h1>
        <p className="mt-1 text-[#F8F9FA]/60">
          Everything you&apos;ve saved from your AI agents, in one place.
        </p>
      </div>

      {tools.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setToolFilter('')}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
              toolFilter === '' ? 'border-[#C8FF00]/60 bg-[#C8FF00]/10 text-[#C8FF00]' : 'border-[#C8FF00]/10 text-[#F8F9FA]/60 hover:border-[#C8FF00]/30'
            }`}
          >
            All agents
          </button>
          {tools.map((tool) => (
            <button
              key={tool}
              onClick={() => setToolFilter(tool)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                toolFilter === tool ? 'border-[#C8FF00]/60 bg-[#C8FF00]/10 text-[#C8FF00]' : 'border-[#C8FF00]/10 text-[#F8F9FA]/60 hover:border-[#C8FF00]/30'
              }`}
            >
              {TOOL_LABELS[tool] ?? tool}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
      )}

      {loading ? (
        <p className="text-[#F8F9FA]/60">Loading your library...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#C8FF00]/10 bg-[#11151E] p-10 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-[#C8FF00]/40" />
          <p className="mt-3 text-[#F8F9FA]/60">
            Nothing saved yet. Open a conversation with an agent and save a response you want to keep.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-[#C8FF00]/10 bg-[#11151E] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#C8FF00]/60">
                    {TOOL_LABELS[item.tool] ?? item.tool} · {item.category}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-white">
                    {item.title || item.prompt.slice(0, 80)}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      disabled={actioningId === item.id}
                      onClick={() => handleRate(item, n)}
                      aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          item.rating && n <= item.rating ? 'fill-[#C8FF00] text-[#C8FF00]' : 'text-[#F8F9FA]/30'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#F8F9FA]/75">{item.output}</p>

              {item.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#C8FF00]/10 px-3 py-1 text-xs text-[#C8FF00]"
                    >
                      <Tag className="h-3 w-3" /> {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between">
                <p className="text-xs text-[#F8F9FA]/40">
                  {new Date(item.created_at).toLocaleDateString()} · {item.tokens_used} tokens
                </p>
                <div className="flex items-center gap-3">
                  <button
                    disabled={actioningId === item.id}
                    onClick={() => handleTogglePublish(item)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/10 px-3 py-1.5 text-xs text-[#F8F9FA]/70 transition hover:border-[#C8FF00]/40 hover:text-white disabled:opacity-50"
                  >
                    {item.is_published ? (
                      <>
                        <Globe className="h-3.5 w-3.5 text-[#C8FF00]" /> Published
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Publish
                      </>
                    )}
                  </button>
                  <button
                    disabled={actioningId === item.id}
                    onClick={() => handleDelete(item)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 px-3 py-1.5 text-xs text-red-300 transition hover:border-red-500/50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
