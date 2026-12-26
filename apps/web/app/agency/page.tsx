import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { DM_Sans } from 'next/font/google'
import { ArrowRight, ArrowUpRight, Check, Mail, MessageCircle } from 'lucide-react'
import RedPhotoBackdrop from '@/components/brand/RedPhotoBackdrop'
import AgencyNav from '@/components/agency/AgencyNav'
import AgencyEnquiryForm from '@/components/agency/AgencyEnquiryForm'
import { SITE } from '@/lib/marketing/content'
import { AGENCY, AGENCY_PROCESS, AGENCY_SERVICES, getPublishedPortfolio } from '@/lib/marketing/agency'

// Same font setup as the platform homepage (app/page.tsx). Headings use the Cinzel brand serif (font-brand).
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-dm-sans' })

export const metadata: Metadata = {
  title: 'Hire OGMJ BRANDS — Brand Development, Websites & Digital Marketing Agency',
  description:
    'OGMJ BRANDS is an international brand development, creative, digital marketing and business growth agency. Book your free 20-minute Growth Audit.',
  alternates: { canonical: '/agency' },
  openGraph: {
    title: 'Hire OGMJ BRANDS — Brand & Growth Agency',
    description: "We don't just make you look good. We bring you clients. Book your free Growth Audit.",
    type: 'website',
    url: '/agency',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'OGMJ BRANDS Agency' }],
  },
}

const whatsappHref = `https://wa.me/${SITE.whatsapp.replace(/[^\d]/g, '')}`

export default function AgencyPage() {
  const portfolio = getPublishedPortfolio()

  return (
    <div className={`${dmSans.variable} relative isolate min-h-screen bg-obsidian font-(family-name:--font-dm-sans) text-content`}>
      {/* Red-washed office photo behind the whole page. */}
      <RedPhotoBackdrop src="/site/service-business.jpg" position="50% 40%" />
      <AgencyNav />

      <main>
        {/* Hero + company introduction */}
        <section className="relative overflow-hidden px-4 pb-20 pt-36 md:px-10 lg:pb-28 lg:pt-44">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <Image src="/site/branding.jpg" alt="" fill priority sizes="100vw" className="object-cover object-[65%_30%] opacity-50 grayscale" />
            {/* Wash the hero photo in OGMJ crimson. */}
            <div className="absolute inset-0 bg-crimson mix-blend-color" />
            <div className="absolute inset-0 bg-crimson-800/30 mix-blend-multiply" />
            <div className="absolute inset-0 bg-linear-to-r from-obsidian via-obsidian/80 to-obsidian/20" />
            <div className="absolute inset-0 bg-linear-to-t from-obsidian via-transparent to-obsidian/70" />
            <div className="absolute -left-40 top-10 size-[520px] rounded-full bg-gold/10 blur-[140px]" />
            <div className="absolute -bottom-40 right-0 size-[420px] rounded-full bg-crimson/15 blur-[140px]" />
          </div>

          <div className="relative mx-auto grid max-w-[1400px] gap-14 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-gold">
                {AGENCY.eyebrow}
              </p>
              <h1 className="font-brand font-semibold mt-6 text-4xl leading-[1.08] sm:text-5xl lg:text-6xl">
                <span className="block">{AGENCY.headline}</span>
                <span className="block text-gold">{AGENCY.accent}</span>
              </h1>
              <p className="mt-8 max-w-2xl text-lg leading-8 text-content-muted">{AGENCY.intro}</p>
              <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
                <a
                  href="#enquiry"
                  className="group inline-flex h-12 items-center gap-3 rounded-full bg-crimson py-1 pl-6 pr-1.5 text-sm font-semibold text-white transition-colors hover:bg-crimson-500"
                >
                  {AGENCY.auditCtaLabel}
                  <span className="flex size-9 items-center justify-center rounded-full bg-obsidian/15 transition-transform group-hover:translate-x-0.5">
                    <ArrowRight className="size-4" />
                  </span>
                </a>
                <a
                  href="#services"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/15 px-7 text-sm font-bold text-content transition-colors hover:border-gold/50 hover:text-gold"
                >
                  See our services
                </a>
              </div>
            </div>

            <aside className="glass-panel rounded-[2rem] p-7 lg:col-span-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Our promise</p>
              <p className="mt-4 text-2xl font-bold leading-snug">&ldquo;{AGENCY.promise}&rdquo;</p>
              <p className="mt-4 text-sm leading-7 text-content-muted">
                One partner for brand, website, content, marketing and automation, so nothing gets lost between agencies.
              </p>
            </aside>
          </div>
        </section>

        {/* Services */}
        <section id="services" className="scroll-mt-24 border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
          <div className="mx-auto max-w-[1400px]">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Services</p>
              <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight sm:text-4xl">
                Everything your brand needs to grow, under one roof.
              </h2>
            </div>

            <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-6">
              {AGENCY_SERVICES.map((service, index) => {
                const Icon = service.icon
                const span = index < 2 ? 'lg:col-span-3' : 'lg:col-span-2'
                return (
                  <article
                    key={service.id}
                    id={service.id}
                    className={`glass-panel group flex flex-col overflow-hidden rounded-[2rem] transition-[translate,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-[0_18px_50px_rgba(0,0,0,0.45),0_0_30px_rgba(225,184,84,0.10)] motion-reduce:translate-none motion-reduce:transition-none ${span}`}
                  >
                    {/* Service photo, washed in crimson like the rest of the site. */}
                    <div className="relative h-44 overflow-hidden sm:h-52">
                      <Image
                        src={service.image}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 50vw, (min-width: 768px) 50vw, 100vw"
                        className="object-cover grayscale transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                      <div className="absolute inset-0 bg-crimson mix-blend-color" />
                      <div className="absolute inset-0 bg-linear-to-t from-obsidian via-obsidian/30 to-transparent" />
                      <div className="absolute bottom-4 left-6 flex size-11 items-center justify-center rounded-2xl border border-gold/30 bg-obsidian/70 text-gold backdrop-blur-md">
                        <Icon className="size-5" strokeWidth={1.75} />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-7 pt-5">
                      <h3 className="text-xl font-bold">{service.title}</h3>
                      <p className="mt-3 text-sm leading-7 text-content-muted">{service.summary}</p>
                      <ul className="mt-6 space-y-2.5">
                        {service.includes.map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-sm text-content">
                            <Check className="mt-0.5 size-4 shrink-0 text-gold" />
                            {item}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                        <a
                          href={`#enquiry-${service.id}`}
                          className="group/cta inline-flex h-11 items-center gap-2 rounded-full bg-crimson px-5 text-sm font-semibold text-white transition-colors hover:bg-crimson-500"
                        >
                          Start this service
                          <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
                        </a>
                        <a
                          href={`${whatsappHref}?text=${encodeURIComponent(`Hi OGMJ BRANDS, I'd like to talk about ${service.title}.`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-content transition-colors hover:border-gold/50 hover:text-gold"
                        >
                          <MessageCircle className="size-4" />
                          Ask on WhatsApp
                        </a>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* Portfolio */}
        <section id="work" className="scroll-mt-24 border-t border-white/5 bg-obsidian-soft/40 px-4 py-24 md:px-10 lg:py-32">
          <div className="mx-auto max-w-[1400px]">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Selected work</p>
              <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight sm:text-4xl">Portfolio & case studies</h2>
            </div>

            {portfolio.length > 0 ? (
              <div className="mt-14 grid gap-5 md:grid-cols-2">
                {portfolio.map((item) => (
                  <article key={item.name} className="glass-panel rounded-[2rem] p-7">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{item.category}</p>
                    <h3 className="mt-3 text-2xl font-bold">{item.name}</h3>
                    <p className="mt-3 text-sm leading-7 text-content-muted">{item.workDelivered}</p>
                    {item.url && (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-gold hover:underline">
                        View project <ArrowUpRight className="size-4" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-14 flex flex-col items-start gap-5 rounded-[2rem] border border-dashed border-white/15 p-8 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-xl text-sm leading-7 text-content-muted">
                  We&apos;re preparing detailed case studies with our clients&apos; permission. Ask to see relevant examples of our work during your free Growth Audit.
                </p>
                <a href="#enquiry" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-gold hover:underline">
                  Request our portfolio <ArrowRight className="size-4" />
                </a>
              </div>
            )}
          </div>
        </section>

        {/* Process */}
        <section id="process" className="scroll-mt-24 border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
          <div className="mx-auto max-w-[1400px]">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">How we work</p>
              <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight sm:text-4xl">A clear process, from first call to growth.</h2>
            </div>
            <ol className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {AGENCY_PROCESS.map((item) => (
                <li key={item.step} className="group glass-panel flex flex-col overflow-hidden rounded-[2rem]">
                  {/* Step photo, washed in crimson like the service cards. */}
                  <div className="relative h-36 overflow-hidden">
                    <Image
                      src={item.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover grayscale transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    <div className="absolute inset-0 bg-crimson mix-blend-color" />
                    <div className="absolute inset-0 bg-linear-to-t from-obsidian via-obsidian/30 to-transparent" />
                    <span className="absolute bottom-3 left-6 font-brand text-4xl font-semibold text-gold/90 drop-shadow">{item.step}</span>
                  </div>
                  <div className="p-7 pt-5">
                    <h3 className="text-lg font-bold">{item.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-content-muted">{item.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Growth Audit + enquiry form */}
        <section id="enquiry" className="scroll-mt-24 border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
          <div className="mx-auto grid max-w-[1400px] gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Free Growth Audit</p>
              <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight sm:text-4xl">{AGENCY.auditCtaLabel}</h2>
              <p className="mt-6 text-base leading-8 text-content-muted">{AGENCY.auditDescription}</p>
              <ul className="mt-8 space-y-3">
                {['Brand and positioning review', 'Website and conversion check', 'Social media and visibility review', 'Your top 3 growth opportunities'].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm">
                    <Check className="size-4 text-gold" /> {item}
                  </li>
                ))}
              </ul>
              <div className="mt-10 space-y-3 text-sm">
                <a href={`mailto:${SITE.email}`} className="flex items-center gap-3 text-content-muted transition-colors hover:text-gold">
                  <Mail className="size-4" /> {SITE.email}
                </a>
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-content-muted transition-colors hover:text-gold">
                  <MessageCircle className="size-4" /> WhatsApp {SITE.whatsapp}
                </a>
              </div>
            </div>
            <div className="lg:col-span-7">
              <AgencyEnquiryForm email={SITE.email} whatsappHref={whatsappHref} />
            </div>
          </div>
        </section>

        {/* Pathway back to the platform */}
        <section className="border-t border-white/5 px-4 py-20 md:px-10">
          <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-6 glass-panel rounded-[2rem] p-8 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Prefer to do it yourself?</p>
              <p className="mt-2 text-2xl font-bold">Explore the OGMJ Business OS</p>
              <p className="mt-2 text-sm text-content-muted">CRM, website builder, automation and AI tools to run and grow your business.</p>
            </div>
            <Link
              href="/"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full border border-gold/40 px-6 text-sm font-bold text-gold transition-colors hover:bg-gold/10"
            >
              Explore OGMJ Business OS <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/5 px-4 py-12 md:px-10">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 text-xs text-content-muted/70 sm:flex-row sm:justify-between">
          <p>Copyright {new Date().getFullYear()} OGMJ Brands. All rights reserved.</p>
          <nav aria-label="Agency footer" className="flex gap-6">
            <Link href="/" className="hover:text-content">Business OS</Link>
            <Link href="/about" className="hover:text-content">About</Link>
            <Link href="/privacy" className="hover:text-content">Privacy</Link>
            <Link href="/terms" className="hover:text-content">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
