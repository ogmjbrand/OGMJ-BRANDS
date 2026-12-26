import React from 'react';
import Wordmark from '@/components/brand/Wordmark';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-ink-950 px-4 py-12">
      {/* Crimson and gold light behind the card */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_20%_10%,rgba(149,27,26,0.28),transparent_70%),radial-gradient(40%_35%_at_85%_90%,rgba(225,184,84,0.12),transparent_70%)]"
      />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Wordmark size="md" tagline="Business OS" />
        </div>

        {/* Auth Pages Container */}
        <div className="relative overflow-hidden rounded-2xl border border-gold/15 bg-ink-900/85 p-8 shadow-2xl shadow-black/50 backdrop-blur-md">
          <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-gold/60 to-transparent" />
          {children}
        </div>

        <div className="mt-8 text-center text-xs text-content-muted">
          <p>© {new Date().getFullYear()} OGMJ BRANDS · Global AI-Powered Growth</p>
        </div>
      </div>
    </div>
  );
}
