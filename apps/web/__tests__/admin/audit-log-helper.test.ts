import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { logPlatformAdminAction } from '@/lib/audit-log';

function makeSupabaseMock(insertResult: { error: { message: string } | null }) {
  const inserted: any[] = [];
  return {
    inserted,
    client: {
      from(table: string) {
        if (table !== 'platform_audit_log') throw new Error(`unexpected table ${table}`);
        return {
          insert(values: any) {
            inserted.push(values);
            return Promise.resolve(insertResult);
          },
        };
      },
    },
  };
}

describe('logPlatformAdminAction', () => {
  it('inserts a row with the ip address from x-forwarded-for', async () => {
    const { client, inserted } = makeSupabaseMock({ error: null });
    const request = new NextRequest('http://localhost/api/admin/payouts/1', {
      headers: { 'x-forwarded-for': '9.9.9.9, 1.1.1.1' },
    });
    await logPlatformAdminAction(client as any, {
      adminId: 'admin-1',
      action: 'payout.update_status',
      targetType: 'payout_request',
      targetId: 'payout-1',
      details: { status: 'paid' },
      request,
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      admin_id: 'admin-1',
      action: 'payout.update_status',
      target_type: 'payout_request',
      target_id: 'payout-1',
      details: { status: 'paid' },
      ip_address: '9.9.9.9',
    });
  });

  it('defaults target_id, target_email, details and ip_address to null/{} when omitted', async () => {
    const { client, inserted } = makeSupabaseMock({ error: null });
    await logPlatformAdminAction(client as any, {
      adminId: 'admin-1',
      action: 'platform_setting.delete',
      targetType: 'platform_setting',
    });
    expect(inserted[0]).toMatchObject({
      target_id: null,
      target_email: null,
      details: {},
      ip_address: null,
    });
  });

  it('REGRESSION: never throws when the insert fails, so a logging failure cannot break the admin action', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = makeSupabaseMock({ error: { message: 'insert failed' } });
    await expect(
      logPlatformAdminAction(client as any, {
        adminId: 'admin-1',
        action: 'platform_setting.create',
        targetType: 'platform_setting',
      })
    ).resolves.toBeUndefined();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
