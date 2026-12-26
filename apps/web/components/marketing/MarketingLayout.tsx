import MarketingHeader from './MarketingHeader'
import MarketingFooter from './MarketingFooter'

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink-950 text-white">
      {/* Soft crimson and gold light at the top of every page, as in the brand design. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(60%_50%_at_15%_0%,rgba(149,27,26,0.22),transparent_70%),radial-gradient(45%_40%_at_90%_10%,rgba(225,184,84,0.10),transparent_70%)]"
      />
      {/* Glows lower down the page too, so the frosted glass cards have colour
          to blur behind them (see .glass-panel in app/globals.css). */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 top-[45%] h-[30rem] w-[30rem] rounded-full bg-crimson/20 blur-[130px]" />
        <div className="absolute -right-32 top-[60%] h-[26rem] w-[26rem] rounded-full bg-gold/10 blur-[120px]" />
      </div>
      <MarketingHeader />
      <main className="relative">{children}</main>
      <MarketingFooter />
    </div>
  )
}
