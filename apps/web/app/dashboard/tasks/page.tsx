'use client'

import React, { useState } from 'react'
import { useTasks } from '@/lib/hooks'
import { CheckSquare, Plus, Sparkles, Trash2, Clock3, Flag } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import { createClient } from '@/lib/supabase/client'
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards'
import type { Task, TaskStatus } from '@/lib/types/database'

const STATUS_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
]

const PRIORITY_STYLES: Record<Task['priority'], string> = {
  low: 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  medium: 'border border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
  high: 'border border-orange-500/40 bg-orange-500/10 text-orange-300',
  urgent: 'border border-red-500/40 bg-red-500/10 text-red-300',
}

export default function TasksPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [newTask, setNewTask] = useState({ title: '', description: '', priority: 'medium' as Task['priority'], dueDate: '' })
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [actioningId, setActioningId] = useState<string | null>(null)
  const { tasks, loading, error, createTask, updateTaskStatus, deleteTask } = useTasks(businessId)

  React.useEffect(() => {
    const fetchBusinessId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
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

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault()
    if (!newTask.title.trim()) {
      setCreateError('Title is required')
      return
    }
    setCreating(true)
    setCreateError(null)
    const errorMessage = await createTask({
      title: newTask.title.trim(),
      description: newTask.description.trim() || undefined,
      priority: newTask.priority,
      due_date: newTask.dueDate ? new Date(newTask.dueDate).toISOString() : undefined,
    })
    setCreating(false)
    if (errorMessage) {
      setCreateError(errorMessage)
      return
    }
    setNewTask({ title: '', description: '', priority: 'medium', dueDate: '' })
    setShowAddModal(false)
  }

  async function handleMoveTask(taskId: string, status: TaskStatus) {
    setActioningId(taskId)
    await updateTaskStatus(taskId, status)
    setActioningId(null)
  }

  async function handleDeleteTask(taskId: string, title: string) {
    if (!window.confirm(`Delete task "${title}"? This cannot be undone.`)) return
    setActioningId(taskId)
    await deleteTask(taskId)
    setActioningId(null)
  }

  const openCount = tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length
  const overdueCount = tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled' && t.due_date && new Date(t.due_date) < new Date()).length
  const completedCount = tasks.filter((t) => t.status === 'completed').length

  if (!businessId) return <div className="p-6">Loading...</div>

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
              <Sparkles className="h-4 w-4" /> Execution, organized
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Move every task from idea to done.</h1>
            <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Track what your team owes next, by priority and due date.</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-5 py-3 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
          >
            <Plus className="h-4 w-4" /> New task
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Open tasks" value={openCount.toString()} description="Still to do or in progress" icon={CheckSquare} accent="gold" />
        <MetricCard title="Overdue" value={overdueCount.toString()} description="Past their due date" icon={Clock3} accent="slate" trend={overdueCount > 0 ? 'Attend' : 'On track'} />
        <MetricCard title="Completed" value={completedCount.toString()} description="Done and dusted" icon={CheckSquare} accent="emerald" trend="Shipped" />
      </div>

      {error && (
        <div className="rounded-[1.6rem] border border-red-500/20 bg-red-500/10 p-6 text-red-300">
          <p>Error loading tasks: {error}</p>
        </div>
      )}

      <SectionPanel title="Task board" subtitle="Drag-free, status-driven: move a task forward with one click">
        {loading ? (
          <div className="flex min-h-[200px] items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#C8FF00]" />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {STATUS_COLUMNS.map((column) => {
              const columnTasks = tasks.filter((t) => t.status === column.status)
              return (
                <div key={column.status} className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-sm font-semibold text-[#C8FF00]">{column.label}</h3>
                    <span className="text-xs text-[#F8F9FA]/40">{columnTasks.length}</span>
                  </div>
                  <div className="space-y-3">
                    {columnTasks.length === 0 ? (
                      <div className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-6 text-center text-sm text-[#F8F9FA]/40">
                        Nothing here
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <div key={task.id} className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-medium text-white">{task.title}</h4>
                            <button
                              onClick={() => handleDeleteTask(task.id, task.title)}
                              disabled={actioningId === task.id}
                              className="text-red-400/70 transition hover:text-red-400 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {task.description ? (
                            <p className="mt-1 text-sm text-[#F8F9FA]/60 line-clamp-2">{task.description}</p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}>
                              <Flag className="h-3 w-3" /> {task.priority}
                            </span>
                            {task.due_date ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#C8FF00]/10 bg-[#0E1116] px-2.5 py-1 text-xs text-[#F8F9FA]/60">
                                <Clock3 className="h-3 w-3" /> {new Date(task.due_date).toLocaleDateString()}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#C8FF00]/10 pt-3">
                            {STATUS_COLUMNS.filter((c) => c.status !== task.status).map((c) => (
                              <button
                                key={c.status}
                                onClick={() => handleMoveTask(task.id, c.status)}
                                disabled={actioningId === task.id}
                                className="rounded-full border border-[#C8FF00]/20 px-3 py-1 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/10 disabled:opacity-50"
                              >
                                Move to {c.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </SectionPanel>

      {showAddModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
            <h2 className="text-xl font-semibold text-white">New task</h2>
            {createError && (
              <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{createError}</div>
            )}
            <form onSubmit={handleAddTask} className="space-y-3">
              <input
                type="text"
                placeholder="Title *"
                value={newTask.title}
                onChange={(e) => setNewTask((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <textarea
                placeholder="Description"
                rows={3}
                value={newTask.description}
                onChange={(e) => setNewTask((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#C8FF00]/70">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask((prev) => ({ ...prev, priority: e.target.value as Task['priority'] }))}
                    className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#C8FF00]/70">Due date</label>
                  <input
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask((prev) => ({ ...prev, dueDate: e.target.value }))}
                    className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setCreateError(null) }}
                  className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                >
                  {creating ? 'Adding...' : 'Add task'}
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}
    </div>
  )
}
