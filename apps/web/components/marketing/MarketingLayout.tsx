import MarketingHeader from './MarketingHeader'
import MarketingFooter from './MarketingFooter'
import RedPhotoBackdrop from '@/components/brand/RedPhotoBackdrop'

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-ink-950 text-white">
      {/* Red-washed studio photo behind every marketing page. */}
      <RedPhotoBackdrop src="/site/branding.jpg" position="60% 35%" />
      {/* Soft crimson and gold light at the top of every page, as in the brand design. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(60%_50%_at_15%_0%,rgba(149,27,26,0.22),transparent_70%),radial-gradient(45%_40%_at_90%_10%,rgba(225,184,84,0.10),transparent_70%)]"
      />
      <MarketingHeader />
      <main className="relative">{children}</main>
      <MarketingFooter />
    </div>
  )
}
