import { describe, expect, it, vi, beforeEach } from 'vitest';

let enrollmentRows: any[] = [
  { id: 'enr-1', sequence_id: 'seq-1', business_id: 'biz-1', contact_id: 'contact-1', current_step: 0, status: 'active', enrolled_at: '2026-01-01T00:00:00Z', metadata: {}, contact: { id: 'contact-1', email: 'a@example.com' } },
];

let insertedEnrollment: any = null;
let updatedEnrollmentCalls: Array<{ values: any; eqCalls: Array<[string, unknown]> }> = [];
let deletedEnrollmentEqCalls: Array<[string, unknown]> = [];
let sequenceCounterUpdates: any[] = [];
let forceInsertConflict = false;

function applyEqFilters(rows: any[], filters: Array<[string, unknown]>) {
  return rows.filter((row) => filters.every(([col, val]) => row[col] === val));
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table === 'sequence_enrollments') {
        return {
          select() {
            const eqFilters: Array<[string, unknown]> = [];
            const builder: any = {
              eq(col: string, val: unknown) {
                eqFilters.push([col, val]);
                return builder;
              },
              order() {
                return Promise.resolve({ data: applyEqFilters(enrollmentRows, eqFilters), error: null });
              },
              then(resolve: any) {
                // refreshSequenceCounters: .select("status").eq("sequence_id", id), awaited directly
                resolve({ data: applyEqFilters(enrollmentRows, eqFilters), error: null });
              },
            };
            return builder;
          },
          insert(values: any) {
            insertedEnrollment = values;
            return {
              select() {
                return this;
              },
              async single() {
                if (forceInsertConflict) {
                  return { data: null, error: { code: '23505', message: 'duplicate key' } };
                }
                return { data: { id: 'enr-new', ...values }, error: null };
              },
            };
          },
          update(values: any) {
            const entry = { values, eqCalls: [] as Array<[string, unknown]> };
            updatedEnrollmentCalls.push(entry);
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
                deletedEnrollmentEqCalls.push([col, val]);
                return this;
              },
              then(resolve: any) {
                resolve({ error: null });
              },
            };
          },
        };
      }
      if (table === 'email_sequences') {
        return {
          update(values: any) {
            sequenceCounterUpdates.push(values);
            return {
              eq() {
                return Promise.resolve({ error: null });
              },
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

import { listEnrollments, enrollContact, updateEnrollmentStatus, removeEnrollment } from '@/lib/services/sequence-enrollments.service';

describe('Sequence enrollments service', () => {
  beforeEach(() => {
    enrollmentRows = [
      { id: 'enr-1', sequence_id: 'seq-1', business_id: 'biz-1', contact_id: 'contact-1', current_step: 0, status: 'active', enrolled_at: '2026-01-01T00:00:00Z', metadata: {}, contact: { id: 'contact-1', email: 'a@example.com' } },
    ];
    insertedEnrollment = null;
    updatedEnrollmentCalls = [];
    deletedEnrollmentEqCalls = [];
    sequenceCounterUpdates = [];
    forceInsertConflict = false;
  });

  it("lists a sequence's enrollments with the joined contact", async () => {
    const result = await listEnrollments('biz-1', 'seq-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data?.[0].contact?.email).toBe('a@example.com');
  });

  it('enrolls a contact and refreshes the sequence counters', async () => {
    const result = await enrollContact('biz-1', 'seq-1', 'contact-2');
    expect(result.success).toBe(true);
    expect(insertedEnrollment).toMatchObject({ sequence_id: 'seq-1', business_id: 'biz-1', contact_id: 'contact-2' });
    expect(sequenceCounterUpdates).toHaveLength(1);
    expect(sequenceCounterUpdates[0]).toMatchObject({ total_enrolled: 1 });
  });

  it('REGRESSION: a duplicate enrollment surfaces a clear error instead of a raw Postgres code', async () => {
    forceInsertConflict = true;
    const result = await enrollContact('biz-1', 'seq-1', 'contact-1');
    expect(result.success).toBe(false);
    expect(result.error?.message).toMatch(/already enrolled/i);
  });

  it("REGRESSION: updating an enrollment's status scopes to the owning business, not just the enrollment id", async () => {
    const result = await updateEnrollmentStatus('biz-1', 'enr-1', 'seq-1', 'completed');
    expect(result.success).toBe(true);
    expect(updatedEnrollmentCalls[0].eqCalls).toEqual([['id', 'enr-1'], ['business_id', 'biz-1']]);
    expect(updatedEnrollmentCalls[0].values.completed_at).toBeDefined();
  });

  it("REGRESSION: removing an enrollment scopes the delete to the owning business, not just the enrollment id", async () => {
    const result = await removeEnrollment('biz-1', 'enr-1', 'seq-1');
    expect(result.success).toBe(true);
    expect(deletedEnrollmentEqCalls).toEqual([['id', 'enr-1'], ['business_id', 'biz-1']]);
  });
});
