import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { getPublicTeam, SITE } from '@/lib/marketing/content'
import BrandButton from '@/components/brand/BrandButton'

export const metadata: Metadata = {
  title: 'About — OGMJ BRANDS',
  description: 'Meet the team behind OGMJ BRANDS — the premium global business operating system.',
}

export default function AboutPage() {
  // Team profiles appear only once the founder has verified them (see lib/marketing/content.ts).
  const team = getPublicTeam()

  return (
    <div className="px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="mb-20 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">About us</p>
          <h1 className="font-brand font-semibold mt-4 text-4xl text-white sm:text-5xl">
            Built by founders, for founders who expect more
          </h1>
          <p className="mt-6 text-lg leading-8 text-stone-300">
            OGMJ BRANDS was founded on a simple belief: ambitious entrepreneurs shouldn&apos;t have to juggle five agencies,
            three SaaS tools, and a spreadsheet to launch and scale a premium business. We built the operating system we
            wished existed — one platform that unifies registration, branding, website, CRM, automation, and growth.
          </p>
          <p className="mt-4 text-lg leading-8 text-stone-300">
            Today, we serve founders across the Americas, Europe, and Africa — helping them move from idea to global
            operator with speed, confidence, and measurable outcomes.
          </p>
        </div>

        <div className="mb-20 grid gap-6 sm:grid-cols-3">
          {[
            { value: '9', label: 'Service categories' },
            { value: '10+', label: 'Platform modules' },
            { value: 'Global', label: 'Served online' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-4xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xl">
              <p className="text-4xl font-black text-gold">{stat.value}</p>
              <p className="mt-2 text-sm text-stone-400">{stat.label}</p>
            </div>
          ))}
        </div>

        {team.length > 0 && (
        <>
        <div className="mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">Leadership</p>
          <h2 className="font-brand font-semibold mt-4 text-3xl text-white">The team behind the platform</h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {team.map((member) => (
            <div
              key={member.name}
              className="rounded-4xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl transition hover:border-gold/30"
            >
              <div className="flex items-start gap-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-gold/20 to-gold-800/10 text-xl font-bold text-gold">
                  {member.initials}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">{member.name}</h3>
                  <p className="text-sm text-gold">{member.role}</p>
                  <p className="mt-3 text-sm leading-6 text-stone-300">{member.bio}</p>
                  <a
                    href={member.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block text-sm text-stone-400 transition hover:text-gold"
                  >
                    LinkedIn →
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
        </>
        )}

        <div className="mt-20 rounded-4xl border border-white/10 bg-white/5 p-10 backdrop-blur-xl">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-brand font-semibold text-2xl text-white">Ready to work with us?</h2>
              <p className="mt-2 text-stone-300">
                Reach out at {SITE.email} or book a call with our team.
              </p>
            </div>
            <BrandButton href="/contact">
              Get in Touch
              <ArrowRight className="h-4 w-4" />
            </BrandButton>
          </div>
        </div>
      </div>
    </div>
  )
}


