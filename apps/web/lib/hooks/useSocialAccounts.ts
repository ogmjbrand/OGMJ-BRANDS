'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface SocialAccount {
  id: string
  business_id: string
  platform: string
  account_name: string
  account_id: string | null
  is_active: boolean
  followers: number
  metadata: Record<string, any>
  created_at: string
  updated_at: string
}

export function useSocialAccounts(businessId: string) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAccounts = useCallback(async () => {
    if (!businessId) {
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const { data, error: fetchError } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })

      if (fetchError) throw fetchError

      setAccounts(data || [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch social accounts'
      setError(message)
      console.error('Error fetching social accounts:', err)
    } finally {
      setLoading(false)
    }
  }, [businessId])

  useEffect(() => {
    fetchAccounts()
  }, [fetchAccounts])

  // Registers the account in our own records only — there is no OAuth app
  // wired up yet (same honest stub as social_posts), so access_token /
  // refresh_token stay unset for a later real-OAuth pass.
  const createAccount = useCallback(
    async (input: { platform: string; accountName: string; accountId?: string }) => {
      try {
        const supabase = createClient()
        const { error: createError } = await supabase.from('social_accounts').insert([
          {
            business_id: businessId,
            platform: input.platform,
            account_name: input.accountName,
            account_id: input.accountId || null,
          },
        ])

        if (createError) throw createError
        await fetchAccounts()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to add account'
        setError(message)
        console.error('Error creating social account:', err)
        return message
      }
    },
    [businessId, fetchAccounts]
  )

  const setAccountActive = useCallback(
    async (accountId: string, isActive: boolean) => {
      try {
        const supabase = createClient()
        const { error: updateError } = await supabase
          .from('social_accounts')
          .update({ is_active: isActive })
          .eq('id', accountId)
          .eq('business_id', businessId)

        if (updateError) throw updateError
        await fetchAccounts()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update account'
        setError(message)
        console.error('Error updating social account:', err)
        return message
      }
    },
    [businessId, fetchAccounts]
  )

  const deleteAccount = useCallback(
    async (accountId: string) => {
      try {
        const supabase = createClient()
        const { error: deleteError } = await supabase
          .from('social_accounts')
          .delete()
          .eq('id', accountId)
          .eq('business_id', businessId)

        if (deleteError) throw deleteError
        await fetchAccounts()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remove account'
        setError(message)
        console.error('Error deleting social account:', err)
        return message
      }
    },
    [businessId, fetchAccounts]
  )

  return {
    accounts,
    loading,
    error,
    refetch: fetchAccounts,
    createAccount,
    setAccountActive,
    deleteAccount,
  }
}
