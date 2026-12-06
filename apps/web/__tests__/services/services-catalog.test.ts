import { describe, expect, it, vi, beforeEach } from 'vitest';

let servicesSelectResult: { data: unknown; error: unknown } = {
  data: [{ id: 'service-1', business_id: 'biz-1', name: 'Website design', is_active: true }],
  error: null,
};
let serviceInsertResult: { data: unknown; error: unknown } = {
  data: { id: 'service-new', business_id: 'biz-1', name: 'New service' },
  error: null,
};
let serviceUpdateResult: { data: unknown; error: unknown } = {
  data: { id: 'service-1', business_id: 'biz-1', name: 'Updated service' },
  error: null,
};
let serviceDeleteResult: { error: unknown } = { error: null };

let insertedService: any = null;
let updatedServiceValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];
let deleteEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'services') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          async order() {
            return servicesSelectResult;
          },
          insert(values: any) {
            insertedService = values;
            return {
              select() {
                return this;
              },
              async single() {
                return serviceInsertResult;
              },
            };
          },
          update(values: any) {
            updatedServiceValues = values;
            return {
              eq(key: string, value: unknown) {
                updateEqCalls.push([key, value]);
                return this;
              },
              select() {
                return this;
              },
              async single() {
                return serviceUpdateResult;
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
                resolve(serviceDeleteResult);
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import { listServices, createService, updateService, deleteService } from '@/lib/services/services-catalog.service';

describe('services catalog service', () => {
  beforeEach(() => {
    servicesSelectResult = {
      data: [{ id: 'service-1', business_id: 'biz-1', name: 'Website design', is_active: true }],
      error: null,
    };
    serviceInsertResult = { data: { id: 'service-new', business_id: 'biz-1', name: 'New service' }, error: null };
    serviceUpdateResult = { data: { id: 'service-1', business_id: 'biz-1', name: 'Updated service' }, error: null };
    serviceDeleteResult = { error: null };
    insertedService = null;
    updatedServiceValues = null;
    updateEqCalls = [];
    deleteEqCalls = [];
  });

  it('lists services for a business', async () => {
    const result = await listServices('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].name).toBe('Website design');
  });

  it('creates a service scoped to the business with defaults', async () => {
    const result = await createService('biz-1', { name: 'New service' });
    expect(result.success).toBe(true);
    expect(insertedService).toMatchObject({ business_id: 'biz-1', name: 'New service', currency: 'NGN', price_type: 'fixed' });
  });

  it('scopes update to both the service id and business id (regression)', async () => {
    const result = await updateService('biz-1', 'service-1', { is_active: false });
    expect(result.success).toBe(true);
    expect(updatedServiceValues).toMatchObject({ is_active: false });
    expect(updateEqCalls).toEqual([
      ['id', 'service-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('scopes delete to both the service id and business id (regression)', async () => {
    const result = await deleteService('biz-1', 'service-1');
    expect(result.success).toBe(true);
    expect(deleteEqCalls).toEqual([
      ['id', 'service-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
