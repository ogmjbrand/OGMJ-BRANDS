'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  type Notification,
} from '@/lib/services/notifications.service'

export function useNotifications(businessId: string) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchNotifications = useCallback(async () => {
    if (!businessId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const res = await listNotifications(businessId)
    if (res.success && res.data) {
      setNotifications(res.data)
    } else {
      setError(res.error?.message || 'Failed to load notifications')
    }
    setLoading(false)
  }, [businessId])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  const markRead = useCallback(
    async (notificationId: string) => {
      const res = await markNotificationRead(businessId, notificationId)
      if (res.success) {
        setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n)))
      }
      return res.success ? null : res.error?.message || 'Failed to mark as read'
    },
    [businessId]
  )

  const markAllRead = useCallback(async () => {
    const res = await markAllNotificationsRead(businessId)
    if (res.success) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    }
    return res.success ? null : res.error?.message || 'Failed to mark all as read'
  }, [businessId])

  const remove = useCallback(
    async (notificationId: string) => {
      const res = await deleteNotification(businessId, notificationId)
      if (res.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId))
      }
      return res.success ? null : res.error?.message || 'Failed to delete notification'
    },
    [businessId]
  )

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refetch: fetchNotifications,
    markRead,
    markAllRead,
    remove,
  }
}
