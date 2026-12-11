'use client'

import React, { useState } from 'react'
import { useConversations } from '@/lib/hooks'
import { Plus, Send, MessageCircle, Sparkles, BellOff, Bell, UserPlus, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { listTeamMembers, type TeamMember } from '@/lib/services/team.service'

export default function InboxPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [messageInput, setMessageInput] = useState('')
  const [showParticipants, setShowParticipants] = useState(false)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [newParticipantUserId, setNewParticipantUserId] = useState('')
  const [currentUserId, setCurrentUserId] = useState<string>('')
  const {
    conversations,
    selectedConversation,
    setSelectedConversation,
    messages,
    participants,
    unreadByConversation,
    sendMessage,
    createConversation,
    setMuted,
    addParticipant,
    removeParticipant,
  } = useConversations(businessId)

  React.useEffect(() => {
    const fetchBusinessId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setCurrentUserId(user.id)
        const { data: business } = await supabase
          .from('business_users')
          .select('business_id')
          .eq('user_id', user.id)
          .limit(1)
          .single()
        if (business) setBusinessId((business as any).business_id)
      }
    }
    fetchBusinessId()
  }, [])

  React.useEffect(() => {
    if (!businessId) return
    listTeamMembers(businessId).then((res) => {
      if (res.success && res.data) setTeamMembers(res.data)
    })
  }, [businessId])

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedConversation) return
    await sendMessage(messageInput, 'text')
    setMessageInput('')
  }

  const handleNewConversation = async () => {
    const conv = await createConversation('New Discussion')
    if (conv) {
      setSelectedConversation(conv)
    }
  }

  const myParticipant = participants.find((p) => p.user_id === currentUserId)
  const availableTeamMembers = teamMembers.filter(
    (m) => !participants.some((p) => p.user_id === m.user_id)
  )

  const handleAddParticipant = async () => {
    if (!selectedConversation || !newParticipantUserId) return
    const err = await addParticipant(selectedConversation.id, newParticipantUserId)
    if (!err) setNewParticipantUserId('')
  }

  if (!businessId) return <div className="p-6">Loading...</div>

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
            <Sparkles className="h-4 w-4" /> Team communication
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Keep collaboration elegant, fast and always in context.</h1>
          <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Move conversations from scattered threads into one calm, connected workspace.</p>
        </div>
      </div>

      <div className="grid h-[calc(100vh-260px)] gap-6 xl:grid-cols-[0.95fr_1.6fr]">
        <div className="flex flex-col rounded-[1.6rem] border border-[#C8FF00]/10 bg-[#0E1116]/90">
          <div className="flex items-center justify-between border-b border-[#C8FF00]/10 p-4">
            <h2 className="font-semibold text-white">Conversations</h2>
            <button onClick={handleNewConversation} className="rounded-full bg-[#C8FF00]/10 p-2 text-[#C8FF00] transition hover:bg-[#C8FF00]/20">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-4 text-center text-[#F8F9FA]/60">
                <MessageCircle className="mx-auto mb-2 h-8 w-8 text-[#C8FF00]/30" />
                <p className="text-sm">No conversations yet</p>
              </div>
            ) : (
              conversations.map((conv) => (
                <div key={conv.id} onClick={() => setSelectedConversation(conv)} className={`cursor-pointer border-b border-[#C8FF00]/5 p-4 transition ${selectedConversation?.id === conv.id ? 'bg-[#C8FF00]/10 border-l-2 border-l-[#C8FF00]' : 'hover:bg-[#C8FF00]/5'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold text-white">{conv.title}</p>
                    {!!unreadByConversation[conv.id] && (
                      <span className="shrink-0 rounded-full bg-[#C8FF00] px-2 py-0.5 text-[11px] font-semibold text-[#07070A]">
                        {unreadByConversation[conv.id]}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#F8F9FA]/60">{new Date(conv.updated_at).toLocaleDateString()}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col rounded-[1.6rem] border border-[#C8FF00]/10 bg-[#0E1116]/90">
          {selectedConversation ? (
            <>
              <div className="flex items-center justify-between border-b border-[#C8FF00]/10 p-4">
                <div>
                  <h2 className="font-semibold text-white">{selectedConversation.title}</h2>
                  <p className="mt-1 text-xs text-[#F8F9FA]/60">{new Date(selectedConversation.updated_at).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => myParticipant && setMuted(selectedConversation.id, !myParticipant.is_muted)}
                    className="rounded-full bg-[#C8FF00]/10 p-2 text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
                    title={myParticipant?.is_muted ? 'Unmute' : 'Mute'}
                  >
                    {myParticipant?.is_muted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => setShowParticipants((v) => !v)}
                    className="rounded-full bg-[#C8FF00]/10 p-2 text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
                    title="Participants"
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {showParticipants && (
                <div className="space-y-3 border-b border-[#C8FF00]/10 bg-[#07070A]/60 p-4">
                  <div className="space-y-2">
                    {participants.map((p) => (
                      <div key={p.user_id} className="flex items-center justify-between gap-2 rounded-[0.9rem] border border-[#C8FF00]/10 bg-[#11151E] px-3 py-2">
                        <span className="truncate text-sm text-white">
                          {(p as any).profile?.name || (p as any).profile?.email || p.user_id}
                          <span className="ml-2 text-xs text-[#C8FF00]/70">{p.role}</span>
                        </span>
                        <button
                          onClick={() => removeParticipant(selectedConversation.id, p.user_id)}
                          className="rounded-full border border-red-500/30 bg-red-500/10 p-1 text-red-400 transition hover:bg-red-500/20"
                          title="Remove"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {availableTeamMembers.length > 0 && (
                    <div className="flex gap-2">
                      <select
                        value={newParticipantUserId}
                        onChange={(e) => setNewParticipantUserId(e.target.value)}
                        className="flex-1 rounded-full border border-[#C8FF00]/10 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden"
                      >
                        <option value="">Add a team member...</option>
                        {availableTeamMembers.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.profile?.name || m.profile?.email || m.user_id}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={handleAddParticipant}
                        disabled={!newParticipantUserId}
                        className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-60"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <div className="py-8 text-center text-[#F8F9FA]/60">
                    <MessageCircle className="mx-auto mb-2 h-8 w-8 text-[#C8FF00]/30" />
                    <p>No messages yet</p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#C8FF00]">{msg.sender?.name || 'Unknown'}</span>
                        <span className="text-xs text-[#F8F9FA]/50">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#C8FF00]/10 p-3 text-white wrap-break-word">{msg.content}</div>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2 border-t border-[#C8FF00]/10 p-4">
                <input type="text" placeholder="Type a message..." value={messageInput} onChange={(e) => setMessageInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()} className="flex-1 rounded-full border border-[#C8FF00]/10 bg-[#07070A] px-4 py-2 text-white outline-hidden placeholder:text-[#F8F9FA]/40" />
                <button onClick={handleSendMessage} className="rounded-full bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-center text-[#F8F9FA]/60">
              <div>
                <MessageCircle className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
                <p>Select a conversation to start messaging</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}



