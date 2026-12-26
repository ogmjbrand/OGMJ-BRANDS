'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BusinessProvider, useBusinessContext } from '@/lib/context/BusinessContext';
import { Portal } from '@/components/ui/portal';
import DashboardSidebar from '@/components/dashboard/shell/DashboardSidebar';
import DashboardTopBar from '@/components/dashboard/shell/DashboardTopBar';
import RedPhotoBackdrop from '@/components/brand/RedPhotoBackdrop';

function DashboardLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // BusinessProvider already validates the session and fetches the user as
  // part of loading the business context — reusing it here instead of
  // running a second, uncoordinated getCurrentUser() means the sidebar
  // shell and the page content resolve off the same fetch instead of the
  // shell appearing early while the actual content waits on its own
  // separate, slower chain.
  const { user, loading, currentBusiness } = useBusinessContext();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <div className="space-y-4 text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-gold/20 border-t-gold"></div>
          <p className="text-gold/70">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-screen bg-ink-950">
      {/* Red-washed office photo with crimson and gold light behind the glass panels. */}
      <RedPhotoBackdrop src="/site/cta-bg.jpg" position="65% 40%" />
      {/* Overlay for mobile drawer -- portaled to document.body: PageTransition's
          motion.div (animated via CSS transform) is this layout's ancestor on
          every /dashboard/* route, and a transformed ancestor becomes the
          containing block for `position: fixed` descendants, which breaks
          fixed positioning on any route whose content overflows the viewport. */}
      {sidebarOpen && (
        <Portal>
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </Portal>
      )}

      {/* Sidebar Navigation -- same portal reasoning as the overlay above. */}
      <Portal>
        <DashboardSidebar
          pathname={pathname}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          userEmail={user?.email}
        />
      </Portal>

      <div className="relative lg:ml-72">
        <DashboardTopBar
          onOpenMenu={() => setSidebarOpen(true)}
          businessName={currentBusiness?.name}
          userEmail={user?.email}
        />

        {/* Main Content */}
        <main className="p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BusinessProvider>
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </BusinessProvider>
  );
}
