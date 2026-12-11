'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Circle, X } from 'lucide-react'
import {
  getOnboardingProgress,
  completeOnboardingStep,
  undoOnboardingStep,
  dismissOnboarding,
  ONBOARDING_STEPS,
  type OnboardingProgress,
} from '@/lib/services/onboarding.service'

const STEP_LINKS: Record<string, string> = {
  business_profile: '/dashboard/settings',
  first_contact: '/dashboard/crm/contacts',
  first_product: '/dashboard/products',
  invite_team: '/dashboard/team',
  explore_pipeline: '/dashboard/crm/deals',
}

export function OnboardingChecklist({ businessId }: { businessId: string }) {
  const [progress, setProgress] = useState<OnboardingProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getOnboardingProgress(businessId).then((res) => {
      if (!active) return
      if (res.success) setProgress(res.data ?? null)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [businessId])

  async function toggleStep(stepKey: string, isDone: boolean) {
    setBusyKey(stepKey)
    const res = isDone ? await undoOnboardingStep(businessId, stepKey) : await completeOnboardingStep(businessId, stepKey)
    if (res.success) setProgress(res.data ?? null)
    setBusyKey(null)
  }

  async function handleDismiss() {
    const res = await dismissOnboarding(businessId)
    if (res.success) setProgress(res.data ?? null)
  }

  if (loading || dismissed || !progress || progress.is_complete) return null

  const completed = new Set(progress.completed_steps)
  const skipped = new Set(progress.skipped_steps)
  const doneCount = completed.size + skipped.size

  return (
    <div className="space-y-4 rounded-[1.75rem] border border-[#C8FF00]/10 bg-[#0E1116]/90 p-5 shadow-[0_0_0_1px_rgba(200,255,0,0.06),0_22px_60px_rgba(0,0,0,0.35)] backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Getting started</h3>
          <p className="mt-1 text-sm text-[#C8FF00]/70">{doneCount} of {ONBOARDING_STEPS.length} steps done</p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="inline-flex items-center gap-1 text-sm font-medium text-[#F8F9FA]/50 transition hover:text-white"
        >
          <X className="h-4 w-4" /> Hide for now
        </button>
      </div>
      <div className="space-y-2">
        {ONBOARDING_STEPS.map((step) => {
          const isDone = completed.has(step.key) || skipped.has(step.key)
          return (
            <div
              key={step.key}
              className="flex items-center justify-between gap-3 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-3"
            >
              <button
                onClick={() => toggleStep(step.key, isDone)}
                disabled={busyKey === step.key}
                className="flex items-center gap-3 text-left disabled:opacity-60"
              >
                {isDone ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C8FF00]" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-[#F8F9FA]/30" />
                )}
                <div>
                  <p className={`text-sm font-medium ${isDone ? 'text-[#F8F9FA]/50 line-through' : 'text-white'}`}>{step.title}</p>
                  <p className="text-xs text-[#F8F9FA]/50">{step.description}</p>
                </div>
              </button>
              {!isDone && STEP_LINKS[step.key] && (
                <Link
                  href={STEP_LINKS[step.key]}
                  className="shrink-0 rounded-full bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
                >
                  Go
                </Link>
              )}
            </div>
          )
        })}
      </div>
      {doneCount === ONBOARDING_STEPS.length && (
        <button
          onClick={handleDismiss}
          className="mt-2 rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
        >
          All done — dismiss
        </button>
      )}
    </div>
  )
}
