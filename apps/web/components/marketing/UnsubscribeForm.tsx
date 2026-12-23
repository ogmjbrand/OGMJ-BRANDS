'use client';

import { useState } from 'react';
import { MailX, CheckCircle2 } from 'lucide-react';

export default function UnsubscribeForm({
  initialEmail,
  initiallyDone,
  token,
}: {
  initialEmail: string;
  initiallyDone: boolean;
  token: string | null;
}) {
  const [email] = useState(initialEmail);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(initiallyDone);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload = token ? { token, reason: reason || undefined } : null;
    if (!payload) {
      setError('This unsubscribe link is missing its token. Please use the link from the original email.');
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/email/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body?.error || 'Something went wrong. Please try again.');
      } else {
        setDone(true);
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      {done ? (
        <>
          <CheckCircle2 className="mb-4 h-10 w-10 text-emerald" />
          <h1 className="font-brand font-semibold text-xl text-white">You&apos;ve been unsubscribed</h1>
          <p className="mt-2 text-sm text-[#F8F9FA]/60">
            {email ? `${email} will` : 'You will'} no longer receive marketing emails from us. It may take a few
            minutes to fully take effect.
          </p>
        </>
      ) : (
        <>
          <MailX className="mb-4 h-10 w-10 text-gold" />
          <h1 className="font-brand font-semibold text-xl text-white">Unsubscribe from emails</h1>
          <p className="mt-2 text-sm text-[#F8F9FA]/60">
            {email ? `Confirm that you want to stop receiving marketing emails at ${email}.` : 'Confirm that you want to stop receiving marketing emails.'}
          </p>

          <form onSubmit={handleConfirm} className="mt-6 w-full space-y-3">
            <textarea
              rows={2}
              placeholder="Let us know why (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-obsidian-panel px-3 py-2 text-sm text-white placeholder-white/30 focus:border-gold/40 focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={submitting || !token}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-crimson px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {submitting ? 'Unsubscribing…' : 'Confirm unsubscribe'}
            </button>
            {error ? <p className="text-xs text-red-400">{error}</p> : null}
            {!token ? (
              <p className="text-xs text-red-400">
                This link is missing its token. Please use the unsubscribe link from the original email.
              </p>
            ) : null}
          </form>
        </>
      )}
    </div>
  );
}
