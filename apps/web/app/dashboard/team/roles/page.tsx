'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, ShieldPlus, AlertCircle, UserPlus, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listPermissionRoles,
  createPermissionRole,
  updatePermissionRole,
  deletePermissionRole,
  listRoleAssignments,
  assignRole,
  unassignRole,
  type PermissionRole,
  type RoleAssignment,
} from '@/lib/services/permission-roles.service';
import { listTeamMembers, type TeamMember } from '@/lib/services/team.service';

const EMPTY_FORM = { name: '', description: '', permissions: '', color: '#6B7280' };

export default function PermissionRolesPage() {
  const { currentBusiness } = useBusinessContext();
  const [roles, setRoles] = useState<PermissionRole[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignment[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [assigningRoleId, setAssigningRoleId] = useState<string | null>(null);
  const [memberToAssign, setMemberToAssign] = useState('');

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [rolesResult, assignmentsResult, membersResult] = await Promise.all([
      listPermissionRoles(currentBusiness.id),
      listRoleAssignments(currentBusiness.id),
      listTeamMembers(currentBusiness.id),
    ]);
    if (rolesResult.success && rolesResult.data) {
      setRoles(rolesResult.data);
    } else {
      setError(rolesResult.error?.message || 'Failed to load custom roles');
    }
    if (assignmentsResult.success && assignmentsResult.data) {
      setAssignments(assignmentsResult.data);
    }
    if (membersResult.success && membersResult.data) {
      setMembers(membersResult.data);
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

  function openEditModal(role: PermissionRole) {
    setEditingId(role.id);
    setForm({
      name: role.name,
      description: role.description || '',
      permissions: role.permissions.join(', '),
      color: role.color,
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
      permissions: form.permissions
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      color: form.color,
    };

    const result = editingId
      ? await updatePermissionRole(editingId, payload)
      : await createPermissionRole(currentBusiness.id, payload);

    setSaving(false);
    if (!result.success) {
      setError(result.error?.message || 'Failed to save role');
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  }

  async function handleDeleteRole(roleId: string, name: string) {
    if (!window.confirm(`Delete the "${name}" role? Members assigned to it will lose it.`)) return;
    setActioningId(roleId);
    const result = await deletePermissionRole(roleId);
    if (result.success) {
      setRoles((prev) => prev.filter((r) => r.id !== roleId));
      setAssignments((prev) => prev.filter((a) => a.role_id !== roleId));
    } else {
      alert(result.error?.message || 'Failed to delete role');
    }
    setActioningId(null);
  }

  async function handleAssign(roleId: string) {
    if (!currentBusiness || !memberToAssign) return;
    setActioningId(roleId);
    const result = await assignRole(currentBusiness.id, memberToAssign, roleId);
    if (result.success && result.data) {
      setAssignments((prev) => [result.data as RoleAssignment, ...prev]);
      setMemberToAssign('');
      setAssigningRoleId(null);
    } else {
      alert(result.error?.message || 'Failed to assign role');
    }
    setActioningId(null);
  }

  async function handleUnassign(assignmentId: string) {
    if (!currentBusiness) return;
    setActioningId(assignmentId);
    const result = await unassignRole(currentBusiness.id, assignmentId);
    if (result.success) {
      setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
    } else {
      alert(result.error?.message || 'Failed to remove the role');
    }
    setActioningId(null);
  }

  function memberLabel(userId: string): string {
    const member = members.find((m) => m.user_id === userId);
    return member?.profile?.name || member?.profile?.email || userId;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/dashboard/team" className="inline-flex items-center gap-1 text-xs text-[#C8FF00]/60 hover:text-[#C8FF00] transition mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Team
          </Link>
          <h1 className="text-4xl font-bold text-white">Custom Roles</h1>
          <p className="text-[#C8FF00]/70 mt-2">
            Define granular permission roles and assign them to members, on top of their base team role
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Role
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
            <p className="text-[#C8FF00]/70">Loading roles...</p>
          </div>
        </div>
      ) : roles.length === 0 ? (
        <div className="p-12 text-center bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl">
          <ShieldPlus className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">No custom roles yet</p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Create your first role
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((role) => {
            const roleAssignments = assignments.filter((a) => a.role_id === role.id);
            return (
              <div
                key={role.id}
                className="p-4 bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl"
                style={{ borderLeftColor: role.color, borderLeftWidth: 3 }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      onClick={() => openEditModal(role)}
                      className="text-left font-semibold text-white hover:text-[#C8FF00] transition"
                    >
                      {role.name}
                    </button>
                    {role.description ? <p className="text-xs text-[#C8FF00]/50 mt-0.5">{role.description}</p> : null}
                  </div>
                  <button
                    onClick={() => handleDeleteRole(role.id, role.name)}
                    disabled={actioningId === role.id}
                    className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {role.permissions.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {role.permissions.map((p) => (
                      <span key={p} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#C8FF00]/10 text-[#C8FF00]">
                        {p}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-4 border-t border-[#C8FF00]/10 pt-3 space-y-2">
                  {roleAssignments.length === 0 ? (
                    <p className="text-xs text-[#C8FF00]/40">Not assigned to anyone yet</p>
                  ) : (
                    roleAssignments.map((a) => (
                      <div key={a.id} className="flex items-center justify-between text-sm">
                        <span className="text-[#F8F9FA]/80">{memberLabel(a.user_id)}</span>
                        <button
                          onClick={() => handleUnassign(a.id)}
                          disabled={actioningId === a.id}
                          className="text-red-400/60 hover:text-red-400 transition disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}

                  {assigningRoleId === role.id ? (
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={memberToAssign}
                        onChange={(e) => setMemberToAssign(e.target.value)}
                        className="flex-1 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                      >
                        <option value="">Select a member</option>
                        {members.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.profile?.name || m.profile?.email}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleAssign(role.id)}
                        disabled={!memberToAssign || actioningId === role.id}
                        className="rounded-lg bg-[#C8FF00] px-3 py-1.5 text-xs font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setAssigningRoleId(role.id);
                        setMemberToAssign('');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C8FF00] hover:text-[#C8FF00]/80 transition pt-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Assign member
                    </button>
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
                <ShieldPlus className="w-5 h-5 text-[#C8FF00]" />
                {editingId ? 'Edit role' : 'New role'}
              </h2>
              <form onSubmit={handleSave} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Role name (e.g. Billing Manager)"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <textarea
                  placeholder="Description (optional)"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <input
                  type="text"
                  placeholder="Permissions, comma separated (e.g. invoices.view, invoices.send)"
                  value={form.permissions}
                  onChange={(e) => setForm((f) => ({ ...f, permissions: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <div>
                  <label className="mb-1 block text-xs text-[#C8FF00]/70">Color</label>
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                    className="h-9 w-16 rounded-lg border border-[#C8FF00]/20 bg-[#07070A]"
                  />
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
