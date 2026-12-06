'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, FolderKanban, AlertCircle, Users, DollarSign } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listProjects,
  createProject,
  updateProject,
  deleteProject,
  listClientsForPicker,
  type Project,
  type ProjectStatus,
  type ProjectPriority,
} from '@/lib/services/projects.service';

const STATUS_COLUMNS: { status: ProjectStatus; label: string }[] = [
  { status: 'planning', label: 'Planning' },
  { status: 'active', label: 'Active' },
  { status: 'on_hold', label: 'On hold' },
  { status: 'completed', label: 'Completed' },
  { status: 'cancelled', label: 'Cancelled' },
];

const PRIORITY_STYLES: Record<ProjectPriority, string> = {
  low: 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  medium: 'border border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
  high: 'border border-orange-500/40 bg-orange-500/10 text-orange-300',
};

const EMPTY_FORM = {
  name: '',
  description: '',
  client_id: '',
  priority: 'medium' as ProjectPriority,
  budget: '',
  start_date: '',
  end_date: '',
};

export default function ProjectsPage() {
  const { currentBusiness } = useBusinessContext();
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [projectsResult, clientsResult] = await Promise.all([
      listProjects(currentBusiness.id),
      listClientsForPicker(currentBusiness.id),
    ]);
    if (projectsResult.success && projectsResult.data) {
      setProjects(projectsResult.data.items);
    } else {
      setError(projectsResult.error?.message || 'Failed to load projects');
    }
    if (clientsResult.success && clientsResult.data) {
      setClients(clientsResult.data);
    }
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEditModal(project: Project) {
    setEditingId(project.id);
    setForm({
      name: project.name,
      description: project.description || '',
      client_id: project.client_id || '',
      priority: project.priority,
      budget: project.budget != null ? String(project.budget) : '',
      start_date: project.start_date || '',
      end_date: project.end_date || '',
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim()) return;

    setSaving(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      client_id: form.client_id || null,
      priority: form.priority,
      budget: form.budget ? parseFloat(form.budget) : null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
    };

    const result = editingId
      ? await updateProject(currentBusiness.id, editingId, payload)
      : await createProject(currentBusiness.id, payload);

    setSaving(false);
    if (!result.success) {
      setError(result.error?.message || 'Failed to save project');
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  }

  async function handleMove(projectId: string, status: ProjectStatus) {
    if (!currentBusiness) return;
    setActioningId(projectId);
    const result = await updateProject(currentBusiness.id, projectId, { status });
    if (result.success && result.data) {
      setProjects((prev) => prev.map((p) => (p.id === projectId ? (result.data as Project) : p)));
    }
    setActioningId(null);
  }

  async function handleDelete(projectId: string, name: string) {
    if (!currentBusiness) return;
    if (!window.confirm(`Delete project "${name}"? This cannot be undone.`)) return;
    setActioningId(projectId);
    const result = await deleteProject(currentBusiness.id, projectId);
    if (result.success) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } else {
      alert(result.error?.message || 'Failed to delete project');
    }
    setActioningId(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Client Projects</h1>
          <p className="text-[#C8FF00]/70 mt-2">Track delivery work from kickoff to close-out</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Project
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
          <p className="text-[#FF6B6B] text-sm">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="text-center space-y-4">
            <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
            <p className="text-[#C8FF00]/70">Loading projects...</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {STATUS_COLUMNS.map((column) => {
            const columnProjects = projects.filter((p) => p.status === column.status);
            return (
              <div
                key={column.status}
                className="min-w-[260px] bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-white">{column.label}</h3>
                  <span className="text-xs text-[#C8FF00]/50">{columnProjects.length}</span>
                </div>

                <div className="space-y-3">
                  {columnProjects.length === 0 ? (
                    <div className="p-6 text-center text-[#C8FF00]/50 text-sm">No projects</div>
                  ) : (
                    columnProjects.map((project) => (
                      <div
                        key={project.id}
                        className="p-3 bg-[#07070A] rounded-lg border border-[#C8FF00]/10 hover:border-[#C8FF00]/30 transition"
                        style={{ borderLeftColor: project.color, borderLeftWidth: 3 }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            onClick={() => openEditModal(project)}
                            className="text-left font-medium text-white text-sm hover:text-[#C8FF00] transition"
                          >
                            {project.name}
                          </button>
                          <button
                            onClick={() => handleDelete(project.id, project.name)}
                            disabled={actioningId === project.id}
                            className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {project.clients ? (
                          <p className="mt-1 flex items-center gap-1 text-xs text-[#C8FF00]/50">
                            <Users className="w-3 h-3" /> {project.clients.name}
                          </p>
                        ) : null}
                        {project.budget != null ? (
                          <p className="mt-1 flex items-center gap-1 text-xs text-[#C8FF00]/50">
                            <DollarSign className="w-3 h-3" /> {project.budget.toLocaleString()}
                          </p>
                        ) : null}
                        <div className="mt-2 flex items-center justify-between">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${PRIORITY_STYLES[project.priority]}`}
                          >
                            {project.priority}
                          </span>
                          <span className="text-xs text-[#C8FF00]/50">{project.progress}%</span>
                        </div>
                        <div className="mt-2 h-1.5 rounded-full bg-[#C8FF00]/10">
                          <div
                            className="h-1.5 rounded-full bg-[#C8FF00]"
                            style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#C8FF00]/10 pt-2">
                          {STATUS_COLUMNS.filter((c) => c.status !== project.status).map((c) => (
                            <button
                              key={c.status}
                              onClick={() => handleMove(project.id, c.status)}
                              disabled={actioningId === project.id}
                              className="rounded-full border border-[#C8FF00]/20 px-2 py-0.5 text-[10px] font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/10 disabled:opacity-50"
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-[#C8FF00]" />
                {editingId ? 'Edit project' : 'New project'}
              </h2>
              <form onSubmit={handleSave} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Project name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <textarea
                  placeholder="Description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <select
                  value={form.client_id}
                  onChange={(e) => setForm((f) => ({ ...f, client_id: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                >
                  <option value="">No client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#C8FF00]/70">Priority</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as ProjectPriority }))}
                      className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#C8FF00]/70">Budget</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={form.budget}
                      onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                      className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#C8FF00]/70">Start date</label>
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                      className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#C8FF00]/70">End date</label>
                    <input
                      type="date"
                      value={form.end_date}
                      onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                      className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    />
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingId(null);
                    }}
                    className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
