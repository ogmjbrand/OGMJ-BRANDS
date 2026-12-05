'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { DiscountCode } from '@/lib/types/database'

export function useDiscountCodes(businessId: string) {
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchDiscountCodes = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const { data, error: fetchError } = await supabase
        .from('discount_codes')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })

      if (fetchError) throw fetchError

      setDiscountCodes(data || [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch discount codes'
      setError(message)
      console.error('Error fetching discount codes:', err)
    } finally {
      setLoading(false)
    }
  }, [businessId])

  useEffect(() => {
    fetchDiscountCodes()
  }, [fetchDiscountCodes])

  const createDiscountCode = useCallback(
    async (discountCode: Omit<DiscountCode, 'id' | 'times_used' | 'created_at' | 'updated_at'>) => {
      try {
        const supabase = createClient()
        const { error: createError } = await supabase
          .from('discount_codes')
          .insert([{ ...discountCode, business_id: businessId }])

        if (createError) throw createError
        await fetchDiscountCodes()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create discount code'
        setError(message)
        console.error('Error creating discount code:', err)
        return message
      }
    },
    [businessId, fetchDiscountCodes]
  )

  const updateDiscountCode = useCallback(
    async (discountCodeId: string, updates: Partial<DiscountCode>) => {
      try {
        const supabase = createClient()
        const { error: updateError } = await supabase
          .from('discount_codes')
          .update({
            ...updates,
            updated_at: new Date().toISOString(),
          })
          .eq('id', discountCodeId)

        if (updateError) throw updateError
        await fetchDiscountCodes()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update discount code'
        setError(message)
        console.error('Error updating discount code:', err)
        return message
      }
    },
    [fetchDiscountCodes]
  )

  const toggleActive = useCallback(
    async (discountCodeId: string, isActive: boolean) => {
      return updateDiscountCode(discountCodeId, { is_active: isActive })
    },
    [updateDiscountCode]
  )

  const deleteDiscountCode = useCallback(
    async (discountCodeId: string) => {
      try {
        const supabase = createClient()
        const { error: deleteError } = await supabase
          .from('discount_codes')
          .delete()
          .eq('id', discountCodeId)

        if (deleteError) throw deleteError
        await fetchDiscountCodes()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete discount code'
        setError(message)
        console.error('Error deleting discount code:', err)
        return message
      }
    },
    [fetchDiscountCodes]
  )

  return {
    discountCodes,
    loading,
    error,
    refetch: fetchDiscountCodes,
    createDiscountCode,
    updateDiscountCode,
    toggleActive,
    deleteDiscountCode,
  }
}
