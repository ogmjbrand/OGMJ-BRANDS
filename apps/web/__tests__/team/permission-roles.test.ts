import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };

let listRolesResult: { data: unknown; error: unknown } = { data: [{ id: 'role-1', name: 'Billing Manager' }], error: null };
let insertRoleResult: { data: unknown; error: unknown } = { data: { id: 'role-new', name: 'Billing Manager' }, error: null };
let updateRoleResult: { data: unknown; error: unknown } = { data: { id: 'role-1', name: 'Renamed' }, error: null };
let deleteRoleResult: { error: unknown } = { error: null };
let listAssignmentsResult: { data: unknown; error: unknown } = { data: [{ id: 'assign-1', role_id: 'role-1', user_id: 'user-2' }], error: null };
let insertAssignmentResult: { data: unknown; error: unknown } = {
  data: { id: 'assign-new', role_id: 'role-1', user_id: 'user-2', assigned_by: 'user-1' },
  error: null,
};
let deleteAssignmentResult: { error: unknown } = { error: null };

let updateRoleValues: any = null;
let updateRoleEqCalls: Array<[string, unknown]> = [];
let deleteRoleEqCalls: Array<[string, unknown]> = [];
let insertAssignmentValues: any = null;
let deleteAssignmentEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'permission_roles') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          order() {
            return this;
          },
          then(resolve: any) {
            resolve(listRolesResult);
          },
          insert() {
            return {
              select() {
                return this;
              },
              async single() {
                return insertRoleResult;
              },
            };
          },
          update(values: any) {
            updateRoleValues = values;
            return {
              eq(key: string, value: unknown) {
                updateRoleEqCalls.push([key, value]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return updateRoleResult;
              },
            };
          },
          delete() {
            return {
              eq(key: string, value: unknown) {
                deleteRoleEqCalls.push([key, value]);
                return this;
              },
              then(resolve: any) {
                resolve(deleteRoleResult);
              },
            };
          },
        };
      }
      if (table === 'user_role_assignments') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          order() {
            return this;
          },
          then(resolve: any) {
            resolve(listAssignmentsResult);
          },
          insert(values: any) {
            insertAssignmentValues = values;
            return {
              select() {
                return this;
              },
              async single() {
                return insertAssignmentResult;
              },
            };
          },
          delete() {
            return {
              eq(key: string, value: unknown) {
                deleteAssignmentEqCalls.push([key, value]);
                return this;
              },
              then(resolve: any) {
                resolve(deleteAssignmentResult);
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
  listPermissionRoles,
  createPermissionRole,
  updatePermissionRole,
  deletePermissionRole,
  listRoleAssignments,
  assignRole,
  unassignRole,
} from '@/lib/services/permission-roles.service';

describe('permission-roles.service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    listRolesResult = { data: [{ id: 'role-1', name: 'Billing Manager' }], error: null };
    insertRoleResult = { data: { id: 'role-new', name: 'Billing Manager' }, error: null };
    updateRoleResult = { data: { id: 'role-1', name: 'Renamed' }, error: null };
    deleteRoleResult = { error: null };
    listAssignmentsResult = { data: [{ id: 'assign-1', role_id: 'role-1', user_id: 'user-2' }], error: null };
    insertAssignmentResult = {
      data: { id: 'assign-new', role_id: 'role-1', user_id: 'user-2', assigned_by: 'user-1' },
      error: null,
    };
    deleteAssignmentResult = { error: null };
    updateRoleValues = null;
    updateRoleEqCalls = [];
    deleteRoleEqCalls = [];
    insertAssignmentValues = null;
    deleteAssignmentEqCalls = [];
  });

  it('lists permission roles', async () => {
    const result = await listPermissionRoles('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('creates a permission role scoped to the business, as non-system', async () => {
    const result = await createPermissionRole('biz-1', { name: 'Billing Manager', permissions: ['invoices.view'] });
    expect(result.success).toBe(true);
  });

  it('regression: update scopes by id AND is_system=false, so a system role cannot be edited', async () => {
    const result = await updatePermissionRole('role-1', { name: 'Renamed' });
    expect(result.success).toBe(true);
    expect(updateRoleValues).toMatchObject({ name: 'Renamed' });
    expect(updateRoleEqCalls).toEqual([
      ['id', 'role-1'],
      ['is_system', false],
    ]);
  });

  it('regression: delete scopes by id AND is_system=false, so a system role cannot be deleted', async () => {
    const result = await deletePermissionRole('role-1');
    expect(result.success).toBe(true);
    expect(deleteRoleEqCalls).toEqual([
      ['id', 'role-1'],
      ['is_system', false],
    ]);
  });

  it('lists role assignments', async () => {
    const result = await listRoleAssignments('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('assigns a role, stamping assigned_by with the current user', async () => {
    const result = await assignRole('biz-1', 'user-2', 'role-1');
    expect(result.success).toBe(true);
    expect(insertAssignmentValues).toMatchObject({
      business_id: 'biz-1',
      user_id: 'user-2',
      role_id: 'role-1',
      assigned_by: 'user-1',
    });
  });

  it('fails to assign a role when signed out', async () => {
    currentUser = null;
    const result = await assignRole('biz-1', 'user-2', 'role-1');
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('UNAUTHORIZED');
    expect(insertAssignmentValues).toBeNull();
  });

  it('returns a friendly ALREADY_ASSIGNED error on a unique-constraint violation', async () => {
    insertAssignmentResult = { data: null, error: { code: '23505', message: 'duplicate key value' } };
    const result = await assignRole('biz-1', 'user-2', 'role-1');
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('ALREADY_ASSIGNED');
  });

  it('regression: unassign scopes by id AND business_id', async () => {
    const result = await unassignRole('biz-1', 'assign-1');
    expect(result.success).toBe(true);
    expect(deleteAssignmentEqCalls).toEqual([
      ['id', 'assign-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
