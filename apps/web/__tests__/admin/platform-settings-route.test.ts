import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'admin-1', email: 'admin@example.com' };
let isAdmin = true;
let settingsRows: any[] = [
  { id: 'set-1', key: 'maintenance_mode', value: false, description: 'Disable public access', updated_at: '2026-01-01T00:00:00Z' },
];
let insertedValues: any = null;
let updatedValues: { key: string; values: any } | null = null;
let deletedKey: string | null = null;
let auditLogInserts: any[] = [];

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      rpc: (fn: string) => {
        if (fn === 'get_platform_admin_status') {
          return Promise.resolve({ data: { isCurrentUserAdmin: isAdmin, hasAnyAdmin: true }, error: null });
        }
        throw new Error(`unexpected rpc ${fn}`);
      },
      from(table: string) {
        if (table === 'platform_audit_log') {
          return {
            insert(values: any) {
              auditLogInserts.push(values);
              return Promise.resolve({ data: null, error: null });
            },
          };
        }
        if (table !== 'platform_settings') throw new Error(`unexpected table ${table}`);
        return {
          select() {
            return this;
          },
          order() {
            return Promise.resolve({ data: settingsRows, error: null });
          },
          eq(_col: string, value: string) {
            this._eqKey = value;
            return this;
          },
          insert(values: any) {
            insertedValues = values;
            return {
              select() {
                return this;
              },
              async single() {
                return { data: { id: 'new-id', ...insertedValues }, error: null };
              },
            };
          },
          update(values: any) {
            return {
              eq: (_col: string, key: string) => {
                updatedValues = { key, values };
                return {
                  select() {
                    return this;
                  },
                  async single() {
                    const existing = settingsRows.find((s) => s.key === key);
                    if (!existing) return { data: null, error: null };
                    return { data: { ...existing, ...values }, error: null };
                  },
                };
              },
            };
          },
          delete() {
            return {
              eq: (_col: string, key: string) => {
                deletedKey = key;
                return Promise.resolve({ data: null, error: null });
              },
            };
          },
        };
      },
    }),
}));

function makeGetRequest() {
  return new NextRequest('http://localhost/api/admin/settings');
}

function makePostRequest(body: any) {
  return new NextRequest('http://localhost/api/admin/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makePatchRequest(body: any) {
  return new NextRequest('http://localhost/api/admin/settings/maintenance_mode', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const keyParams = { params: Promise.resolve({ key: 'maintenance_mode' }) };

describe('Platform settings admin routes', () => {
  beforeEach(() => {
    currentUser = { id: 'admin-1', email: 'admin@example.com' };
    isAdmin = true;
    insertedValues = null;
    updatedValues = null;
    deletedKey = null;
    auditLogInserts = [];
  });

  it('rejects an unauthenticated list request', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/admin/settings/route');
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('lets any authenticated user list settings (read policy is public, writes are admin-gated)', async () => {
    const { GET } = await import('@/app/api/admin/settings/route');
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
  });

  it("REGRESSION: a non-admin user can't create a setting", async () => {
    isAdmin = false;
    const { POST } = await import('@/app/api/admin/settings/route');
    const res = await POST(makePostRequest({ key: 'new_flag', value: true }));
    expect(res.status).toBe(403);
    expect(insertedValues).toBeNull();
    expect(auditLogInserts).toHaveLength(0);
  });

  it('creates a setting as an admin', async () => {
    const { POST } = await import('@/app/api/admin/settings/route');
    const res = await POST(makePostRequest({ key: 'signup_enabled', value: true, description: 'Allow new signups' }));
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(insertedValues.key).toBe('signup_enabled');
    expect(insertedValues.value).toBe(true);
    expect(auditLogInserts).toHaveLength(1);
    expect(auditLogInserts[0].action).toBe('platform_setting.create');
  });

  it("REGRESSION: a non-admin user can't update a setting", async () => {
    isAdmin = false;
    const { PATCH } = await import('@/app/api/admin/settings/[key]/route');
    const res = await PATCH(makePatchRequest({ value: true }), keyParams);
    expect(res.status).toBe(403);
    expect(updatedValues).toBeNull();
  });

  it('updates a setting value as an admin', async () => {
    const { PATCH } = await import('@/app/api/admin/settings/[key]/route');
    const res = await PATCH(makePatchRequest({ value: true }), keyParams);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(updatedValues?.key).toBe('maintenance_mode');
    expect(updatedValues?.values.value).toBe(true);
    expect(auditLogInserts).toHaveLength(1);
    expect(auditLogInserts[0].action).toBe('platform_setting.update');
  });

  it("REGRESSION: a non-admin user can't delete a setting", async () => {
    isAdmin = false;
    const { DELETE } = await import('@/app/api/admin/settings/[key]/route');
    const res = await DELETE(makePatchRequest({}), keyParams);
    expect(res.status).toBe(403);
    expect(deletedKey).toBeNull();
  });

  it('deletes a setting as an admin', async () => {
    const { DELETE } = await import('@/app/api/admin/settings/[key]/route');
    const res = await DELETE(makePatchRequest({}), keyParams);
    expect(res.status).toBe(200);
    expect(deletedKey).toBe('maintenance_mode');
    expect(auditLogInserts).toHaveLength(1);
    expect(auditLogInserts[0].action).toBe('platform_setting.delete');
  });
});
