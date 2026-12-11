'use client';

import React from 'react';
import { Compass, PenSquare, Mail, Search, Share2, MessageCircle, Megaphone, Star, Clapperboard, Users, Handshake, Brain, Workflow, FlaskConical, CalendarRange } from 'lucide-react';
import { ModuleCard } from '@/components/dashboard/EmpireCards';

export default function MarketingHubPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Marketing</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Your AI-powered marketing department — brand strategy and content, generated and refined right here.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ModuleCard
          title="Brand Strategy"
          description="Answer a short interview and get a full strategy: positioning, personas, SWOT, content pillars, and a 12-month roadmap."
          icon={Compass}
          href="/dashboard/marketing/brand-strategy"
        />
        <ModuleCard
          title="Content Studio"
          description="Generate publish-ready blog posts, social captions, email copy, ad copy, and more — grounded in your brand strategy."
          icon={PenSquare}
          href="/dashboard/marketing/content"
        />
        <ModuleCard
          title="Email Marketing"
          description="Create and send campaigns to your contacts, with AI-assisted copy and delivery tracking."
          icon={Mail}
          href="/dashboard/marketing/email"
        />
        <ModuleCard
          title="SEO Assistant"
          description="AI-generated meta tags, keywords, and content gap analysis against your brand strategy."
          icon={Search}
          href="/dashboard/marketing/seo"
        />
        <ModuleCard
          title="Social Media"
          description="Plan your content calendar and draft posts with AI in the Social studio."
          icon={Share2}
          href="/dashboard/social"
        />
        <ModuleCard
          title="WhatsApp Marketing"
          description="Broadcast short, AI-drafted messages to your contacts over WhatsApp."
          icon={MessageCircle}
          href="/dashboard/marketing/whatsapp"
        />
        <ModuleCard
          title="Advertising"
          description="Plan campaigns and generate AI ad copy for Meta, Google, LinkedIn, and TikTok."
          icon={Megaphone}
          href="/dashboard/marketing/ads"
        />
        <ModuleCard
          title="Reviews & Reputation"
          description="Log reviews from every platform in one place and draft on-brand responses with AI."
          icon={Star}
          href="/dashboard/marketing/reviews"
        />
        <ModuleCard
          title="Creative Studio"
          description="Generate a creative brief — concept, visual direction, shot list — for your next video or image campaign."
          icon={Clapperboard}
          href="/dashboard/marketing/creative"
        />
        <ModuleCard
          title="Influencer Marketing"
          description="Track influencer relationships from first contact to collab, with AI-drafted outreach."
          icon={Users}
          href="/dashboard/marketing/influencers"
        />
        <ModuleCard
          title="Affiliate Program"
          description="Run your own affiliate program — referral codes, commission rates, and sales tracking."
          icon={Handshake}
          href="/dashboard/marketing/affiliates"
        />
        <ModuleCard
          title="Automation"
          description="Build automated marketing workflows — triggers, actions, and sequences — in Workflows."
          icon={Workflow}
          href="/dashboard/workflows"
        />
        <ModuleCard
          title="A/B Testing"
          description="Test variants of email subject lines, campaigns, and content, then declare a winner."
          icon={FlaskConical}
          href="/dashboard/marketing/ab-tests"
        />
        <ModuleCard
          title="Campaigns"
          description="Plan and status-track campaigns across any channel — draft, schedule, and cancel from one place."
          icon={CalendarRange}
          href="/dashboard/marketing/campaigns"
        />
        <ModuleCard
          title="AI CMO Briefing"
          description="An executive briefing synthesized across every marketing module — wins, concerns, and this week's priorities."
          icon={Brain}
          href="/dashboard/marketing/cmo"
        />
      </div>
    </div>
  );
}
