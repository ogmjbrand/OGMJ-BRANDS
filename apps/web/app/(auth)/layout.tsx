import React from 'react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-obsidian via-obsidian-soft to-obsidian">
      <div className="w-full max-w-md">
        {/* Auth Pages Container */}
        <div className="backdrop-blur-md bg-obsidian-soft/80 border border-gold/10 rounded-2xl p-8 shadow-2xl">
          {children}
        </div>

        {/* Decorative Footer */}
        <div className="mt-8 text-center text-xs text-gold/50">
          <p>© 2026 OGMJ BRANDS — Global AI-Powered Growth</p>
        </div>
      </div>
    </div>
  );
}



