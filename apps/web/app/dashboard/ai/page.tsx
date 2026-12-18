'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Cpu,
  BrainCircuit,
  MessageSquareText,
  ShieldCheck,
  TrendingUp,
  Send,
  Square,
  Trash2,
  KeyRound,
  User,
  Bookmark,
  Check,
  Settings,
  Power,
} from 'lucide-react';
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { getCurrentUser } from '@/lib/auth';
import { saveAIContent } from '@/lib/services/ai-content.service';
import {
  listAIToolConfigs,
  upsertAIToolConfig,
  type AIToolConfig,
} from '@/lib/services/ai-tool-configs.service';

type ChatRole = 'user' | 'assistant';

interface ChatMessage {
  role: ChatRole;
  content: string;
}

const agents = [
  { id: 'ceo', label: 'CEO Agent', role: 'Executive command', focus: 'Prioritizes growth, revenue health and board-ready insight.', icon: BrainCircuit },
  { id: 'strategist', label: 'Brand Strategist', role: 'Identity systems', focus: 'Keeps messaging, voice and visual consistency sharp.', icon: Sparkles },
  { id: 'marketing', label: 'Marketing Agent', role: 'Funnel growth', focus: 'Builds campaigns, offers and lifecycle journeys.', icon: TrendingUp },
  { id: 'content', label: 'Content Agent', role: 'Asset production', focus: 'Generates briefs, scripts and content plans.', icon: MessageSquareText },
  { id: 'compliance', label: 'Compliance Agent', role: 'Risk control', focus: 'Reviews documents, standards and operating guardrails.', icon: ShieldCheck },
];

const quickPrompts = [
  'Draft a launch plan for a premium service rollout.',
  'Create an investor update with KPI highlights.',
  'Suggest a 7-day CRM automation sequence.',
  'Write a payment reminder email that keeps the relationship warm.',
];

/**
 * Splits assistant text on URLs so a propose_website_edit tool result's
 * reviewUrl (or any other link the model mentions) renders as something the
 * user can actually click, instead of inert plain text.
 */
function renderMessageContent(content: string): React.ReactNode {
  const parts = content.split(/(\/dashboard\/builder\/[^\s)]+|https?:\/\/[^\s)]+)/g);
  return parts.map((part, index) => {
    if (/^\/dashboard\/builder\//.test(part)) {
      return (
        <Link key={index} href={part} className="underline decoration-dotted underline-offset-2 text-[#C8FF00] hover:text-[#C8FF00]/80">
          {part}
        </Link>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-dotted underline-offset-2 text-[#C8FF00] hover:text-[#C8FF00]/80"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export default function AIPage() {
  const { currentBusiness } = useBusinessContext();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string>('ceo');
  const [savedIndexes, setSavedIndexes] = useState<Set<number>>(new Set());
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [toolConfigs, setToolConfigs] = useState<Record<string, AIToolConfig>>({});
  const [settingsFor, setSettingsFor] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeAgent = agents.find((a) => a.id === selectedAgent) ?? agents[0];

  useEffect(() => {
    if (!currentBusiness) return;
    listAIToolConfigs(currentBusiness.id).then((res) => {
      if (res.success && res.data) {
        const byKey: Record<string, AIToolConfig> = {};
        for (const row of res.data) byKey[row.tool_key] = row;
        setToolConfigs(byKey);
      }
    });
  }, [currentBusiness]);

  const quickStats = useMemo(() => [
    { title: 'Empire agents', value: String(agents.length), description: 'Specialist perspectives on one shared context', icon: Cpu, accent: 'gold' as const },
    { title: 'Model', value: 'Claude Opus', description: 'Frontier intelligence behind every answer', icon: Sparkles, accent: 'emerald' as const, trend: 'Streaming' },
    { title: 'Turnaround', value: 'Seconds', description: 'From question to shippable output', icon: BrainCircuit, accent: 'slate' as const, trend: 'Real-time' },
  ], []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  }

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;

    const history: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(history);
    setInput('');
    setError(null);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, agent: selectedAgent }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError({
          message: body?.error ?? `Request failed (${res.status})`,
          hint: body?.hint,
        });
        setMessages(history.slice(0, -1));
        setInput(content);
        return;
      }

      setMessages([...history, { role: 'assistant', content: '' }]);
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let assistantText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantText += decoder.decode(value, { stream: true });
        const snapshot = assistantText;
        setMessages([...history, { role: 'assistant', content: snapshot }]);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError({ message: 'Connection lost while generating — please try again.' });
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  }

  async function handleSave(index: number, prompt: string, output: string) {
    if (!currentBusiness || savedIndexes.has(index) || savingIndex !== null) return;
    setSavingIndex(index);
    try {
      const user = await getCurrentUser();
      if (!user) return;
      const res = await saveAIContent(currentBusiness.id, user.id, {
        tool: selectedAgent,
        prompt,
        output,
        title: output.slice(0, 80),
      });
      if (res.success) {
        setSavedIndexes((prev) => new Set(prev).add(index));
      }
    } finally {
      setSavingIndex(null);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
              <Sparkles className="h-4 w-4" /> Empire AI — your unfair advantage
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
              Every empire starts as a conversation.
            </h1>
            <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">
              Ask once, and your CEO, brand, growth, content and compliance agents answer
              with work you can ship — plans, campaigns, emails and sequences wired into
              the rest of your operating system.
            </p>
            <Link
              href="/dashboard/ai/memory"
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline"
            >
              Business memory →
            </Link>
          </div>
          <div className="rounded-3xl border border-[#C8FF00]/10 bg-[#11151E]/90 p-4 text-sm text-[#F8F9FA]/70">
            <p className="font-semibold text-white">Speaking with: {activeAgent.label}</p>
            <p className="mt-2">{activeAgent.focus}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {quickStats.map((item) => (
          <MetricCard key={item.title} {...item} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.9fr]">
        <SectionPanel
          title="AI command room"
          subtitle={`Direct ${activeAgent.label.toLowerCase()} with one focused request`}
          actionLabel="Content library"
          actionHref="/dashboard/ai/library"
        >
          <div
            ref={scrollRef}
            className="max-h-[480px] min-h-[260px] space-y-4 overflow-y-auto rounded-[1.4rem] border border-[#C8FF00]/10 bg-[#07070A] p-4"
          >
            {messages.length === 0 && (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-4 text-center">
                <p className="max-w-md text-sm text-[#F8F9FA]/60">
                  This is a live line to your empire agents. Start with one of these, or
                  ask anything about your business:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {quickPrompts.map((item) => (
                    <button
                      key={item}
                      onClick={() => sendMessage(item)}
                      className="rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-4 py-2 text-xs text-[#F8F9FA]/70 transition hover:border-[#C8FF00]/40 hover:text-white sm:text-sm"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'assistant' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-[#C8FF00]/15 text-[#C8FF00]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-[1.2rem] px-4 py-3 text-sm leading-7 ${
                    message.role === 'user'
                      ? 'bg-[#C8FF00]/15 text-white'
                      : 'border border-[#C8FF00]/10 bg-[#11151E] text-[#F8F9FA]/85'
                  }`}
                >
                  {message.content ? (
                    renderMessageContent(message.content)
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[#F8F9FA]/50">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#C8FF00]" />
                      Thinking…
                    </span>
                  )}
                  {message.role === 'assistant' && message.content && !streaming && (
                    <button
                      onClick={() =>
                        handleSave(index, messages[index - 1]?.content ?? '', message.content)
                      }
                      disabled={savedIndexes.has(index) || savingIndex === index}
                      className="mt-2 flex items-center gap-1.5 text-xs text-[#F8F9FA]/40 transition hover:text-[#C8FF00] disabled:cursor-default disabled:text-[#C8FF00]"
                    >
                      {savedIndexes.has(index) ? (
                        <>
                          <Check className="h-3 w-3" /> Saved to library
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3 w-3" /> {savingIndex === index ? 'Saving...' : 'Save to library'}
                        </>
                      )}
                    </button>
                  )}
                </div>
                {message.role === 'user' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="mt-4 rounded-[1.2rem] border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              <p className="flex items-center gap-2 font-semibold">
                <KeyRound className="h-4 w-4" /> {error.message}
              </p>
              {error.hint && <p className="mt-1 text-amber-200/80">{error.hint}</p>}
            </div>
          )}

          <div className="mt-4">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask the ${activeAgent.label.toLowerCase()} to draft a launch, investor update, campaign plan or automation sequence…`}
              rows={3}
              className="w-full rounded-[1.4rem] border border-[#C8FF00]/10 bg-[#07070A] p-4 text-sm text-white outline-hidden ring-0 transition focus:border-[#C8FF00]"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {messages.length > 0 && (
                <button
                  onClick={() => {
                    stopStreaming();
                    setMessages([]);
                    setError(null);
                    setSavedIndexes(new Set());
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-4 py-2 text-xs text-[#F8F9FA]/60 transition hover:border-[#C8FF00]/40 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" /> New conversation
                </button>
              )}
              <span className="text-xs text-[#F8F9FA]/40">Enter to send · Shift+Enter for a new line</span>
              {streaming ? (
                <button
                  onClick={stopStreaming}
                  className="ml-auto inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/40 bg-[#11151E] px-5 py-2.5 text-sm font-semibold text-[#C8FF00] transition hover:bg-[#C8FF00]/10"
                >
                  <Square className="h-4 w-4" /> Stop
                </button>
              ) : (
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  className="ml-auto inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-5 py-2.5 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send className="h-4 w-4" /> Send
                </button>
              )}
            </div>
          </div>
        </SectionPanel>

        <SectionPanel title="Agent network" subtitle="Choose who takes the brief — each agent thinks differently">
          <div className="space-y-3">
            {agents.map((agent) => {
              const Icon = agent.icon;
              const selected = agent.id === selectedAgent;
              const disabled = toolConfigs[agent.id]?.is_enabled === false;
              return (
                <div
                  key={agent.id}
                  className={`w-full rounded-[1.4rem] border p-4 text-left transition ${
                    selected
                      ? 'border-[#C8FF00]/60 bg-[#C8FF00]/10'
                      : 'border-[#C8FF00]/10 bg-[#11151E] hover:border-[#C8FF00]/30'
                  } ${disabled ? 'opacity-50' : ''}`}
                >
                  <button onClick={() => setSelectedAgent(agent.id)} className="w-full text-left">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                          selected ? 'bg-[#C8FF00]/20 text-[#C8FF00]' : 'bg-white/5 text-[#F8F9FA]/60'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">{agent.label}</p>
                        <p className="text-xs uppercase tracking-[0.2em] text-[#F8F9FA]/40">{agent.role}</p>
                      </div>
                      {selected && (
                        <span className="ml-auto rounded-full bg-[#C8FF00]/20 px-3 py-1 text-xs font-semibold text-[#C8FF00]">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs leading-5 text-[#F8F9FA]/60">{agent.focus}</p>
                  </button>
                  <div className="mt-3 flex items-center justify-between">
                    {disabled && <span className="text-xs font-medium text-amber-400">Disabled for this business</span>}
                    <button
                      onClick={() => setSettingsFor(agent.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#C8FF00]/10 bg-[#07070A] px-3 py-1 text-xs text-[#F8F9FA]/50 transition hover:border-[#C8FF00]/40 hover:text-white"
                    >
                      <Settings className="h-3 w-3" /> Configure
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionPanel>
      </div>

      {settingsFor && currentBusiness && (
        <AgentSettingsModal
          agent={agents.find((a) => a.id === settingsFor)!}
          businessId={currentBusiness.id}
          config={toolConfigs[settingsFor]}
          onClose={() => setSettingsFor(null)}
          onSaved={(updated) => {
            setToolConfigs((prev) => ({ ...prev, [updated.tool_key]: updated }));
            setSettingsFor(null);
          }}
        />
      )}
    </div>
  );
}

function AgentSettingsModal({
  agent,
  businessId,
  config,
  onClose,
  onSaved,
}: {
  agent: { id: string; label: string };
  businessId: string;
  config: AIToolConfig | undefined;
  onClose: () => void;
  onSaved: (config: AIToolConfig) => void;
}) {
  const [isEnabled, setIsEnabled] = useState(config?.is_enabled ?? true);
  const [customInstructions, setCustomInstructions] = useState(config?.config?.custom_instructions ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    const res = await upsertAIToolConfig(businessId, agent.id, {
      isEnabled,
      config: { custom_instructions: customInstructions.trim() },
    });
    setSaving(false);
    if (res.success && res.data) {
      onSaved(res.data);
    } else {
      setSaveError(res.error?.message ?? 'Failed to save');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-[1.6rem] border border-[#C8FF00]/10 bg-[#0E1116] p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-white">{agent.label} settings</h2>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Enable or disable this agent for your team, and add custom instructions it should always follow.
        </p>

        <button
          onClick={() => setIsEnabled((v) => !v)}
          className={`mt-5 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
            isEnabled
              ? 'border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]'
              : 'border-white/10 bg-white/5 text-[#F8F9FA]/60'
          }`}
        >
          <Power className="h-4 w-4" /> {isEnabled ? 'Enabled' : 'Disabled'}
        </button>

        <label className="mt-5 block text-sm font-medium text-[#F8F9FA]/80">
          Custom instructions
          <textarea
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            rows={4}
            placeholder="e.g. Always mention our 30-day return policy."
            className="mt-2 w-full rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#07070A] p-3 text-sm text-white outline-hidden focus:border-[#C8FF00]"
          />
        </label>

        {saveError && <p className="mt-3 text-sm text-amber-400">{saveError}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-4 py-2 text-sm text-[#F8F9FA]/70 hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-full bg-[#C8FF00] px-5 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

