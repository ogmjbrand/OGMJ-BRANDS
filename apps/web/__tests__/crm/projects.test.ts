import { describe, expect, it, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };

let projectsSelectResult: { data: unknown; error: unknown; count: number } = {
  data: [{ id: 'project-1', business_id: 'biz-1', name: 'Website revamp' }],
  error: null,
  count: 1,
};
let projectInsertResult: { data: unknown; error: unknown } = {
  data: { id: 'project-new', business_id: 'biz-1', name: 'New project' },
  error: null,
};
let projectUpdateResult: { data: unknown; error: unknown } = {
  data: { id: 'project-1', business_id: 'biz-1', name: 'Updated project' },
  error: null,
};
let projectDeleteResult: { error: unknown } = { error: null };
let clientsListResult: { data: unknown; error: unknown } = {
  data: [{ id: 'client-1', name: 'Acme Co' }],
  error: null,
};

let insertedProject: any = null;
let updatedProjectValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'projects') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          order() {
            return projectsSelectResult;
          },
          insert(values: any) {
            insertedProject = values;
            return {
              select() {
                return this;
              },
              async single() {
                return projectInsertResult;
              },
            };
          },
          update(values: any) {
            updatedProjectValues = values;
            return {
              eq(key: string, value: unknown) {
                updateEqCalls.push([key, value]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return projectUpdateResult;
              },
            };
          },
          delete() {
            return {
              eq(key: string, value: unknown) {
                deleteEqCalls.push([key, value]);
                return this;
              },
              then(resolve: any) {
                resolve(projectDeleteResult);
              },
            };
          },
        };
      }
      if (table === 'clients') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          order() {
            return clientsListResult;
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import { listProjects, createProject, updateProject, deleteProject, listClientsForPicker } from '@/lib/services/projects.service';

describe('projects service', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    projectsSelectResult = {
      data: [{ id: 'project-1', business_id: 'biz-1', name: 'Website revamp' }],
      error: null,
      count: 1,
    };
    projectInsertResult = { data: { id: 'project-new', business_id: 'biz-1', name: 'New project' }, error: null };
    projectUpdateResult = { data: { id: 'project-1', business_id: 'biz-1', name: 'Updated project' }, error: null };
    projectDeleteResult = { error: null };
    clientsListResult = { data: [{ id: 'client-1', name: 'Acme Co' }], error: null };
    insertedProject = null;
    updatedProjectValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists projects for a business', async () => {
    const result = await listProjects('biz-1');
    expect(result.success).toBe(true);
    expect(result.data?.items).toHaveLength(1);
    expect(result.data?.items[0].name).toBe('Website revamp');
  });

  it('creates a project scoped to the business', async () => {
    const result = await createProject('biz-1', { name: 'New project' });
    expect(result.success).toBe(true);
    expect(insertedProject).toMatchObject({ business_id: 'biz-1', name: 'New project', client_id: null });
  });

  it('fails to create when the user is signed out', async () => {
    currentUser = null;
    const result = await createProject('biz-1', { name: 'New project' });
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('UNAUTHORIZED');
    expect(insertedProject).toBeNull();
  });

  it('scopes update to both the project id and business id (regression)', async () => {
    const result = await updateProject('biz-1', 'project-1', { status: 'active' });
    expect(result.success).toBe(true);
    expect(updatedProjectValues).toMatchObject({ status: 'active' });
    expect(updateEqCalls).toEqual([
      ['id', 'project-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('scopes delete to both the project id and business id (regression)', async () => {
    const result = await deleteProject('biz-1', 'project-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'project-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('lists clients for the picker', async () => {
    const result = await listClientsForPicker('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toEqual([{ id: 'client-1', name: 'Acme Co' }]);
  });
});
