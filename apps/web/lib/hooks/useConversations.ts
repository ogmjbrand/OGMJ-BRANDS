'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Conversation, Message, MessageType, ConversationParticipant } from '@/lib/types/database'

interface MessageWithSender extends Message {
  sender?: {
    id: string
    name: string | null
    email: string | null
  }
}

export function useConversations(businessId: string) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<MessageWithSender[]>([])
  const [participants, setParticipants] = useState<ConversationParticipant[]>([])
  const [unreadByConversation, setUnreadByConversation] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const subscriptionRef = useRef<any>(null)

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const { data, error: fetchError } = await supabase
        .from('conversations')
        .select('*')
        .eq('business_id', businessId)
        .order('updated_at', { ascending: false })

      if (fetchError) throw fetchError

      setConversations(data || [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch conversations'
      setError(message)
      console.error('Error fetching conversations:', err)
    } finally {
      setLoading(false)
    }
  }, [businessId])

  const fetchMessages = useCallback(async (conversationId: string) => {
    try {
      setError(null)
      const supabase = createClient()

      // messages.sender_id FKs to auth.users, which PostgREST can't embed
      // directly and has no relationship to public.profiles — fetch senders
      // separately and merge instead of embedding.
      const { data, error: fetchError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })

      if (fetchError) throw fetchError

      const rows = data || []
      const senderIds = Array.from(new Set(rows.map((m: any) => m.sender_id).filter(Boolean)))

      let sendersById = new Map<string, { id: string; name: string | null; email: string | null }>()
      if (senderIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, email')
          .in('id', senderIds)

        if (profilesError) throw profilesError
        sendersById = new Map((profiles || []).map((p: any) => [p.id, p]))
      }

      setMessages(rows.map((m: any) => ({ ...m, sender: sendersById.get(m.sender_id) })))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch messages'
      setError(message)
      console.error('Error fetching messages:', err)
    }
  }, [])

  const fetchUnreadCounts = useCallback(async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error: fetchError } = await supabase
        .from('conversation_participants')
        .select('conversation_id, unread_count')
        .eq('business_id', businessId)
        .eq('user_id', user.id)

      if (fetchError) throw fetchError

      const counts: Record<string, number> = {}
      for (const row of data || []) {
        counts[(row as any).conversation_id] = (row as any).unread_count || 0
      }
      setUnreadByConversation(counts)
    } catch (err) {
      console.error('Error fetching unread counts:', err)
    }
  }, [businessId])

  const fetchParticipants = useCallback(async (conversationId: string) => {
    try {
      setError(null)
      const supabase = createClient()

      // user_id FKs to auth.users, same limitation as messages.sender_id —
      // fetch profiles separately and merge instead of embedding.
      const { data, error: fetchError } = await supabase
        .from('conversation_participants')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('joined_at', { ascending: true })

      if (fetchError) throw fetchError

      const rows = (data || []) as ConversationParticipant[]
      const userIds = Array.from(new Set(rows.map((p) => p.user_id)))

      let profilesById = new Map<string, { id: string; name: string | null; email: string | null }>()
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, email')
          .in('id', userIds)

        if (profilesError) throw profilesError
        profilesById = new Map((profiles || []).map((p: any) => [p.id, p]))
      }

      setParticipants(rows.map((p) => ({ ...p, profile: profilesById.get(p.user_id) } as any)))
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch participants'
      setError(message)
      console.error('Error fetching conversation participants:', err)
    }
  }, [])

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) return

        await supabase
          .from('conversation_participants')
          .update({ unread_count: 0, last_read_at: new Date().toISOString() })
          .eq('conversation_id', conversationId)
          .eq('user_id', user.id)

        setUnreadByConversation((prev) => ({ ...prev, [conversationId]: 0 }))
      } catch (err) {
        console.error('Error marking conversation read:', err)
      }
    },
    []
  )

  const setMuted = useCallback(
    async (conversationId: string, isMuted: boolean) => {
      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) return

        const { error: updateError } = await supabase
          .from('conversation_participants')
          .update({ is_muted: isMuted })
          .eq('conversation_id', conversationId)
          .eq('user_id', user.id)

        if (updateError) throw updateError
        setParticipants((prev) =>
          prev.map((p) => (p.user_id === user.id ? { ...p, is_muted: isMuted } : p))
        )
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update mute setting'
        setError(message)
        console.error('Error updating mute setting:', err)
        return message
      }
    },
    []
  )

  const addParticipant = useCallback(
    async (conversationId: string, userId: string) => {
      try {
        const supabase = createClient()
        const { error: insertError } = await supabase.from('conversation_participants').insert([
          {
            conversation_id: conversationId,
            user_id: userId,
            business_id: businessId,
          },
        ])

        if (insertError) throw insertError
        await fetchParticipants(conversationId)
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to add participant'
        setError(message)
        console.error('Error adding conversation participant:', err)
        return message
      }
    },
    [businessId, fetchParticipants]
  )

  const removeParticipant = useCallback(
    async (conversationId: string, userId: string) => {
      try {
        const supabase = createClient()
        const { error: deleteError } = await supabase
          .from('conversation_participants')
          .delete()
          .eq('conversation_id', conversationId)
          .eq('user_id', userId)

        if (deleteError) throw deleteError
        await fetchParticipants(conversationId)
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remove participant'
        setError(message)
        console.error('Error removing conversation participant:', err)
        return message
      }
    },
    [fetchParticipants]
  )

  const subscribeToMessages = useCallback((conversationId: string) => {
    const supabase = createClient()

    if (subscriptionRef.current) {
      subscriptionRef.current.unsubscribe()
    }

    subscriptionRef.current = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as MessageWithSender])
        }
      )
      .subscribe()

    return () => {
      subscriptionRef.current?.unsubscribe()
    }
  }, [])

  useEffect(() => {
    fetchConversations()
    fetchUnreadCounts()
  }, [fetchConversations, fetchUnreadCounts])

  useEffect(() => {
    if (selectedConversation) {
      fetchMessages(selectedConversation.id)
      fetchParticipants(selectedConversation.id)
      markConversationRead(selectedConversation.id)
      const unsubscribe = subscribeToMessages(selectedConversation.id)
      return unsubscribe
    }
  }, [selectedConversation, fetchMessages, fetchParticipants, markConversationRead, subscribeToMessages])

  const sendMessage = useCallback(
    async (content: string, type: MessageType = 'text') => {
      if (!selectedConversation) {
        setError('No conversation selected')
        return
      }

      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) throw new Error('Not authenticated')

        const { error: sendError } = await supabase.from('messages').insert([
          {
            conversation_id: selectedConversation.id,
            business_id: businessId,
            sender_id: user.id,
            content,
            type,
          },
        ])

        if (sendError) throw sendError

        // Best-effort unread bump for everyone else on the conversation —
        // there's no server-side trigger for this yet, so it's only as
        // reliable as this one client's round trip.
        const others = (await supabase
          .from('conversation_participants')
          .select('user_id, unread_count')
          .eq('conversation_id', selectedConversation.id)
          .neq('user_id', user.id)
        ).data as { user_id: string; unread_count: number }[] | null

        for (const participant of others || []) {
          await supabase
            .from('conversation_participants')
            .update({ unread_count: (participant.unread_count || 0) + 1 })
            .eq('conversation_id', selectedConversation.id)
            .eq('user_id', participant.user_id)
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to send message'
        setError(message)
        console.error('Error sending message:', err)
      }
    },
    [selectedConversation, businessId]
  )

  const createConversation = useCallback(
    async (title: string) => {
      try {
        const supabase = createClient()
        const { data, error: createError } = await supabase
          .from('conversations')
          .insert([
            {
              business_id: businessId,
              title,
            },
          ])
          .select()
          .single()

        if (createError) throw createError

        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          await supabase.from('conversation_participants').insert([
            {
              conversation_id: (data as any).id,
              user_id: user.id,
              business_id: businessId,
              role: 'admin',
            },
          ])
        }

        await fetchConversations()
        return data
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create conversation'
        setError(message)
        console.error('Error creating conversation:', err)
        return null
      }
    },
    [businessId, fetchConversations]
  )

  return {
    conversations,
    selectedConversation,
    setSelectedConversation,
    messages,
    participants,
    unreadByConversation,
    loading,
    error,
    sendMessage,
    createConversation,
    setMuted,
    addParticipant,
    removeParticipant,
    refetchConversations: fetchConversations,
  }
}


