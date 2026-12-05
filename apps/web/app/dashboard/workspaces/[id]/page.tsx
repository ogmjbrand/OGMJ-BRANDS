'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, UserPlus, X } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import { listTeamMembers, type TeamMember } from '@/lib/services/team.service';
import {
  listWorkspaces,
  listWorkspaceMembers,
  addWorkspaceMember,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
} from '@/lib/services/workspaces.service';
import type { Workspace, WorkspaceMember, WorkspaceMemberRole } from '@/lib/types';

const ROLE_OPTIONS: WorkspaceMemberRole[] = ['owner', 'admin', 'member', 'viewer'];

export default function WorkspaceDetailPage() {
  const params = useParams();
  const workspaceId = params?.id as string;
  const { currentBusiness } = useBusinessContext();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingUserId, setAddingUserId] = useState('');
  const [addingRole, setAddingRole] = useState<WorkspaceMemberRole>('member');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness || !workspaceId) return;
    setLoading(true);
    const [wsResult, membersResult, teamResult] = await Promise.all([
      listWorkspaces(currentBusiness.id),
      listWorkspaceMembers(currentBusiness.id, workspaceId),
      listTeamMembers(currentBusiness.id),
    ]);
    if (wsResult.success && wsResult.data) {
      const ws = wsResult.data.find((w) => w.id === workspaceId) || null;
      setWorkspace(ws);
      if (!ws) setError('Workspace not found');
    }
    if (membersResult.success && membersResult.data) setMembers(membersResult.data);
    if (teamResult.success && teamResult.data) setTeamMembers(teamResult.data);
    setLoading(false);
  }, [currentBusiness, workspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const profileFor = useCallback(
    (userId: string) => teamMembers.find((m) => m.user_id === userId)?.profile,
    [teamMembers]
  );

  const availableToAdd = teamMembers.filter((tm) => !members.some((m) => m.user_id === tm.user_id));

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !addingUserId) return;
    setAdding(true);
    const result = await addWorkspaceMember(currentBusiness.id, workspaceId, addingUserId, addingRole);
    if (result.success) {
      setAddingUserId('');
      load();
    } else {
      alert(result.error?.message || 'Failed to add member');
    }
    setAdding(false);
  }

  async function handleRoleChange(userId: string, role: WorkspaceMemberRole) {
    const result = await updateWorkspaceMemberRole(workspaceId, userId, role);
    if (result.success) setMembers((prev) => prev.map((m) => (m.user_id === userId ? { ...m, role } : m)));
    else alert(result.error?.message || 'Failed to update role');
  }

  async function handleRemove(userId: string) {
    if (!confirm('Remove this member from the workspace?')) return;
    const result = await removeWorkspaceMember(workspaceId, userId);
    if (result.success) setMembers((prev) => prev.filter((m) => m.user_id !== userId));
    else alert(result.error?.message || 'Failed to remove member');
  }

  if (loading) {
    return <p className="text-sm text-[#F8F9FA]/50">Loading…</p>;
  }

  if (error || !workspace) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/workspaces" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to workspaces
        </Link>
        <p className="text-sm text-red-400">{error || 'Workspace not found'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/workspaces" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to workspaces
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-white">{workspace.name}</h1>
        {workspace.description ? <p className="mt-1 text-sm text-[#F8F9FA]/60">{workspace.description}</p> : null}
      </div>

      <SectionPanel title="Add a member">
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <select
            required
            value={addingUserId}
            onChange={(e) => setAddingUserId(e.target.value)}
            className="min-w-[200px] rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
          >
            <option value="">Select a team member…</option>
            {availableToAdd.map((tm) => (
              <option key={tm.user_id} value={tm.user_id}>
                {tm.profile?.name || tm.profile?.email || tm.user_id}
              </option>
            ))}
          </select>
          <select
            value={addingRole}
            onChange={(e) => setAddingRole(e.target.value as WorkspaceMemberRole)}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={adding || !addingUserId}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {adding ? 'Adding…' : 'Add'}
          </button>
        </form>
        {availableToAdd.length === 0 && teamMembers.length > 0 ? (
          <p className="mt-2 text-xs text-[#F8F9FA]/40">Every business team member is already in this workspace.</p>
        ) : null}
      </SectionPanel>

      <SectionPanel title="Members" subtitle={`${members.length} member${members.length === 1 ? '' : 's'}`}>
        {members.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No members yet.</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => {
              const profile = profileFor(m.user_id);
              return (
                <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{profile?.name || profile?.email || m.user_id}</p>
                    {profile?.name ? <p className="truncate text-xs text-[#F8F9FA]/50">{profile.email}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.user_id, e.target.value as WorkspaceMemberRole)}
                      className="rounded-lg border border-white/10 bg-[#0E1116] px-2 py-1 text-xs text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemove(m.user_id)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
