import { describe, expect, it, vi, beforeEach } from 'vitest';

let workspaceRows: any[] = [
  { id: 'ws-1', business_id: 'biz-1', name: 'Design Team', slug: 'design-team', is_default: false, color: '#10B981', settings: {} },
];
let workspaceMemberRows: any[] = [
  { id: 'wm-1', workspace_id: 'ws-1', business_id: 'biz-1', user_id: 'user-1', role: 'member', is_active: true },
];

let insertedWorkspace: any = null;
let insertAttempts: string[] = [];
let updatedWorkspaceCalls: Array<{ values: any; eqCalls: Array<[string, unknown]> }> = [];
let deletedWorkspaceEqCalls: Array<[string, unknown]> = [];
let insertedMember: any = null;
let updatedMemberCalls: Array<{ values: any; eqCalls: Array<[string, unknown]> }> = [];
let deletedMemberEqCalls: Array<[string, unknown]> = [];

function applyEqFilters(rows: any[], filters: Array<[string, unknown]>) {
  return rows.filter((row) => filters.every(([col, val]) => row[col] === val));
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'workspaces') {
        return {
          select() {
            const eqFilters: Array<[string, unknown]> = [];
            const builder: any = {
              eq(col: string, val: unknown) {
                eqFilters.push([col, val]);
                return builder;
              },
              order() {
                return Promise.resolve({ data: applyEqFilters(workspaceRows, eqFilters), error: null });
              },
            };
            return builder;
          },
          insert(values: any) {
            insertedWorkspace = values;
            insertAttempts.push(values.slug);
            // Simulate a (business_id, slug) unique violation on the first attempt
            // when the fixture already has a row with that slug.
            const collides = workspaceRows.some((r) => r.business_id === values.business_id && r.slug === values.slug);
            return {
              select() {
                return this;
              },
              async single() {
                if (collides) {
                  return { data: null, error: { code: '23505', message: 'duplicate key' } };
                }
                return { data: { id: 'ws-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            const entry = { values, eqCalls: [] as Array<[string, unknown]> };
            updatedWorkspaceCalls.push(entry);
            const obj: any = {
              eq(col: string, val: unknown) {
                entry.eqCalls.push([col, val]);
                return obj;
              },
              neq(col: string, val: unknown) {
                entry.eqCalls.push([`!${col}`, val]);
                return obj;
              },
              select() {
                return obj;
              },
              async single() {
                return { data: { ...workspaceRows[0], ...values }, error: null };
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
            return obj;
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedWorkspaceEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'workspace_members') {
        return {
          select() {
            const eqFilters: Array<[string, unknown]> = [];
            const builder: any = {
              eq(col: string, val: unknown) {
                eqFilters.push([col, val]);
                return builder;
              },
              order() {
                return Promise.resolve({ data: applyEqFilters(workspaceMemberRows, eqFilters), error: null });
              },
            };
            return builder;
          },
          insert(values: any) {
            insertedMember = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'wm-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            const entry = { values, eqCalls: [] as Array<[string, unknown]> };
            updatedMemberCalls.push(entry);
            const obj: any = {
              eq(col: string, val: unknown) {
                entry.eqCalls.push([col, val]);
                return obj;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
            return obj;
          },
          delete() {
            return {
              eq(col: string, val: unknown) {
                deletedMemberEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import {
  listWorkspaces,
  createWorkspace,
  updateWorkspace,
  setDefaultWorkspace,
  deleteWorkspace,
  listWorkspaceMembers,
  addWorkspaceMember,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
} from '@/lib/services/workspaces.service';

describe('Workspaces service', () => {
  beforeEach(() => {
    workspaceRows = [
      { id: 'ws-1', business_id: 'biz-1', name: 'Design Team', slug: 'design-team', is_default: false, color: '#10B981', settings: {} },
    ];
    workspaceMemberRows = [
      { id: 'wm-1', workspace_id: 'ws-1', business_id: 'biz-1', user_id: 'user-1', role: 'member', is_active: true },
    ];
    insertedWorkspace = null;
    insertAttempts = [];
    updatedWorkspaceCalls = [];
    deletedWorkspaceEqCalls = [];
    insertedMember = null;
    updatedMemberCalls = [];
    deletedMemberEqCalls = [];
  });

  it("lists a business's workspaces", async () => {
    const result = await listWorkspaces('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a workspace scoped to the business, without setting created_by', async () => {
    const result = await createWorkspace('biz-1', { name: 'Marketing' });
    expect(result.success).toBe(true);
    expect(insertedWorkspace).toMatchObject({ business_id: 'biz-1', name: 'Marketing', slug: 'marketing' });
    expect(insertedWorkspace.created_by).toBeUndefined();
  });

  it('REGRESSION: retries with a numbered slug on a (business_id, slug) collision instead of failing', async () => {
    const result = await createWorkspace('biz-1', { name: 'Design Team' });
    expect(result.success).toBe(true);
    expect(insertAttempts).toEqual(['design-team', 'design-team-2']);
  });

  it("REGRESSION: updating a workspace scopes the update to the owning business, not just the workspace id", async () => {
    const result = await updateWorkspace('biz-1', 'ws-1', { name: 'Renamed' });
    expect(result.success).toBe(true);
    expect(updatedWorkspaceCalls[updatedWorkspaceCalls.length - 1].eqCalls).toEqual([['id', 'ws-1'], ['business_id', 'biz-1']]);
  });

  it('setting a default workspace clears other workspaces in the business before setting this one', async () => {
    const result = await setDefaultWorkspace('biz-1', 'ws-1');
    expect(result.success).toBe(true);
    expect(updatedWorkspaceCalls).toHaveLength(2);
    expect(updatedWorkspaceCalls[0].values).toEqual({ is_default: false });
    expect(updatedWorkspaceCalls[0].eqCalls).toEqual([['business_id', 'biz-1'], ['!id', 'ws-1']]);
    expect(updatedWorkspaceCalls[1].values).toEqual({ is_default: true });
    expect(updatedWorkspaceCalls[1].eqCalls).toEqual([['id', 'ws-1'], ['business_id', 'biz-1']]);
  });

  it("REGRESSION: deleting a workspace scopes the delete to the owning business, not just the workspace id", async () => {
    const result = await deleteWorkspace('biz-1', 'ws-1');
    expect(result.success).toBe(true);
    expect(deletedWorkspaceEqCalls).toEqual([['id', 'ws-1'], ['business_id', 'biz-1']]);
  });

  it("lists a workspace's members", async () => {
    const result = await listWorkspaceMembers('biz-1', 'ws-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('adds a member to a workspace with a default role', async () => {
    const result = await addWorkspaceMember('biz-1', 'ws-1', 'user-2');
    expect(result.success).toBe(true);
    expect(insertedMember).toMatchObject({ workspace_id: 'ws-1', business_id: 'biz-1', user_id: 'user-2', role: 'member' });
  });

  it("updates a member's role", async () => {
    const result = await updateWorkspaceMemberRole('ws-1', 'user-1', 'admin');
    expect(result.success).toBe(true);
    expect(updatedMemberCalls[0].values).toEqual({ role: 'admin' });
    expect(updatedMemberCalls[0].eqCalls).toEqual([['workspace_id', 'ws-1'], ['user_id', 'user-1']]);
  });

  it('removes a member from a workspace', async () => {
    const result = await removeWorkspaceMember('ws-1', 'user-1');
    expect(result.success).toBe(true);
    expect(deletedMemberEqCalls).toEqual([['workspace_id', 'ws-1'], ['user_id', 'user-1']]);
  });
});
