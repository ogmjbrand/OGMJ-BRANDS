'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Task, TaskStatus } from '@/lib/types/database'

export function useTasks(businessId: string) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = useCallback(async () => {
    if (!businessId) return
    try {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const { data, error: fetchError } = await supabase
        .from('tasks')
        .select('*')
        .eq('business_id', businessId)
        .order('due_date', { ascending: true, nullsFirst: false })

      if (fetchError) throw fetchError

      setTasks((data as Task[]) || [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch tasks'
      setError(message)
      console.error('Error fetching tasks:', err)
    } finally {
      setLoading(false)
    }
  }, [businessId])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  const createTask = useCallback(
    async (task: {
      title: string
      description?: string
      priority?: Task['priority']
      due_date?: string
    }) => {
      try {
        const supabase = createClient()
        const { error } = await supabase
          .from('tasks')
          .insert([{ ...task, business_id: businessId, status: 'todo' }] as any)

        if (error) throw error
        await fetchTasks()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create task'
        setError(message)
        console.error('Error creating task:', err)
        return message
      }
    },
    [businessId, fetchTasks]
  )

  const updateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      try {
        const supabase = createClient()
        const { error } = await supabase
          .from('tasks')
          .update({
            status,
            completed_at: status === 'completed' ? new Date().toISOString() : null,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('id', taskId)

        if (error) throw error
        await fetchTasks()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update task'
        setError(message)
        console.error('Error updating task:', err)
        return message
      }
    },
    [fetchTasks]
  )

  const deleteTask = useCallback(
    async (taskId: string) => {
      try {
        const supabase = createClient()
        const { error } = await supabase.from('tasks').delete().eq('id', taskId)

        if (error) throw error
        await fetchTasks()
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete task'
        setError(message)
        console.error('Error deleting task:', err)
        return message
      }
    },
    [fetchTasks]
  )

  return {
    tasks,
    loading,
    error,
    refetch: fetchTasks,
    createTask,
    updateTaskStatus,
    deleteTask,
  }
}
