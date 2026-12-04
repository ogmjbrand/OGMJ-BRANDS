import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let sequenceResult: { data: unknown; error: unknown } = { data: { id: 'seq-1', business_id: 'biz-1' }, error: null };
let existingSteps: Array<{ position: number }> = [];
let listStepsResult: Array<Record<string, unknown>> = [];
let insertedRows: any[] = [];
let insertResult: { data: unknown; error: unknown } = { data: null, error: null };
let updatedRows: any[] = [];
let updateResult: { data: unknown; error: unknown } = { data: null, error: null };
let deleteCalls: Array<{ stepId: unknown; sequenceId: unknown }> = [];
let deleteResult: { error: unknown } = { error: null };

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'email_sequences') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return sequenceResult;
            },
          };
        }
        if (table === 'business_users') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return accessCheckResult;
            },
          };
        }
        if (table === 'email_sequence_steps') {
          return {
            select(cols: string) {
              this._selectCols = cols;
              return this;
            },
            eq() {
              return this;
            },
            order(_col: string, opts: { ascending: boolean }) {
              this._ascending = opts.ascending;
              return this;
            },
            limit(_n: number) {
              // Chain used by the POST route's "find next position" lookup (select('position')...limit(1)).
              return Promise.resolve({ data: existingSteps, error: null });
            },
            then(resolve: any) {
              // Awaited directly (no .single()/.limit()) by the GET route's list query.
              resolve({ data: listStepsResult, error: null });
            },
            insert(values: any) {
              insertedRows.push(values);
              return {
                select() {
                  return this;
                },
                async single() {
                  return insertResult;
                },
              };
            },
            update(values: any) {
              updatedRows.push(values);
              return {
                eq(key: string, value: unknown) {
                  if (key === 'id') this._stepId = value;
                  if (key === 'sequence_id') this._sequenceId = value;
                  return this;
                },
                select() {
                  return this;
                },
                async single() {
                  return updateResult;
                },
              };
            },
            delete() {
              return {
                eq(key: string, value: unknown) {
                  if (key === 'id') deleteCalls.push({ stepId: value, sequenceId: undefined });
                  if (key === 'sequence_id' && deleteCalls.length > 0) {
                    deleteCalls[deleteCalls.length - 1].sequenceId = value;
                  }
                  return this;
                },
                then(resolve: any) {
                  resolve(deleteResult);
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest(method: string, body?: unknown) {
  return new NextRequest('https://ogmjbrands.com/api/sequences/seq-1/steps', {
    method,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('sequence steps API', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    sequenceResult = { data: { id: 'seq-1', business_id: 'biz-1' }, error: null };
    existingSteps = [];
    listStepsResult = [];
    insertedRows = [];
    insertResult = { data: null, error: null };
    updatedRows = [];
    updateResult = { data: null, error: null };
    deleteCalls = [];
    deleteResult = { error: null };
  });

  describe('GET /api/sequences/[id]/steps', () => {
    it('lists steps for the sequence', async () => {
      listStepsResult = [{ id: 'step-1', subject: 'Welcome' }];
      const { GET } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await GET(makeRequest('GET'), { params: Promise.resolve({ id: 'seq-1' }) });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.data).toEqual(listStepsResult);
    });

    it('returns 404 when the sequence does not exist', async () => {
      sequenceResult = { data: null, error: { code: 'PGRST116' } };
      const { GET } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await GET(makeRequest('GET'), { params: Promise.resolve({ id: 'missing' }) });
      expect(res.status).toBe(404);
    });

    it('returns 403 when the user lacks business access', async () => {
      accessCheckResult = { data: null, error: null };
      const { GET } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await GET(makeRequest('GET'), { params: Promise.resolve({ id: 'seq-1' }) });
      expect(res.status).toBe(403);
    });

    it('returns 401 when unauthenticated', async () => {
      currentUser = null;
      const { GET } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await GET(makeRequest('GET'), { params: Promise.resolve({ id: 'seq-1' }) });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/sequences/[id]/steps', () => {
    it('creates the first step at position 1', async () => {
      existingSteps = [];
      insertResult = { data: { id: 'step-1', position: 1, subject: 'Welcome', html_body: '<p>hi</p>' }, error: null };
      const { POST } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await POST(
        makeRequest('POST', { subject: 'Welcome', html_body: '<p>hi</p>' }),
        { params: Promise.resolve({ id: 'seq-1' }) }
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(insertedRows[0]).toMatchObject({
        sequence_id: 'seq-1',
        business_id: 'biz-1',
        position: 1,
        subject: 'Welcome',
        html_body: '<p>hi</p>',
      });
      expect(body.data.id).toBe('step-1');
    });

    it('appends a new step after the highest existing position', async () => {
      existingSteps = [{ position: 3 }];
      insertResult = { data: { id: 'step-4', position: 4 }, error: null };
      const { POST } = await import('@/app/api/sequences/[id]/steps/route');
      await POST(
        makeRequest('POST', { subject: 'Follow up', html_body: '<p>hi</p>' }),
        { params: Promise.resolve({ id: 'seq-1' }) }
      );

      expect(insertedRows[0].position).toBe(4);
    });

    it('returns 400 when subject or html_body is missing', async () => {
      const { POST } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await POST(makeRequest('POST', { subject: 'Missing body' }), {
        params: Promise.resolve({ id: 'seq-1' }),
      });
      expect(res.status).toBe(400);
      expect(insertedRows).toHaveLength(0);
    });

    it('returns 403 when the user lacks business access', async () => {
      accessCheckResult = { data: null, error: null };
      const { POST } = await import('@/app/api/sequences/[id]/steps/route');
      const res = await POST(
        makeRequest('POST', { subject: 'Welcome', html_body: '<p>hi</p>' }),
        { params: Promise.resolve({ id: 'seq-1' }) }
      );
      expect(res.status).toBe(403);
      expect(insertedRows).toHaveLength(0);
    });
  });

  describe('PUT /api/sequences/[id]/steps/[stepId]', () => {
    it('updates the given fields', async () => {
      updateResult = { data: { id: 'step-1', subject: 'Updated subject' }, error: null };
      const { PUT } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await PUT(makeRequest('PUT', { subject: 'Updated subject' }), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'step-1' }),
      });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(updatedRows[0]).toMatchObject({ subject: 'Updated subject' });
      expect(body.data.subject).toBe('Updated subject');
    });

    it('returns 404 when the step update finds no matching row', async () => {
      updateResult = { data: null, error: null };
      const { PUT } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await PUT(makeRequest('PUT', { subject: 'x' }), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'missing-step' }),
      });
      expect(res.status).toBe(404);
    });

    it('returns 403 when the user lacks business access', async () => {
      accessCheckResult = { data: null, error: null };
      const { PUT } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await PUT(makeRequest('PUT', { subject: 'x' }), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'step-1' }),
      });
      expect(res.status).toBe(403);
      expect(updatedRows).toHaveLength(0);
    });
  });

  describe('DELETE /api/sequences/[id]/steps/[stepId]', () => {
    it('deletes the step scoped to its sequence', async () => {
      const { DELETE } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await DELETE(makeRequest('DELETE'), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'step-1' }),
      });

      expect(res.status).toBe(200);
      expect(deleteCalls[0]).toEqual({ stepId: 'step-1', sequenceId: 'seq-1' });
    });

    it('returns 403 when the user lacks business access', async () => {
      accessCheckResult = { data: null, error: null };
      const { DELETE } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await DELETE(makeRequest('DELETE'), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'step-1' }),
      });
      expect(res.status).toBe(403);
      expect(deleteCalls).toHaveLength(0);
    });

    it('returns 401 when unauthenticated', async () => {
      currentUser = null;
      const { DELETE } = await import('@/app/api/sequences/[id]/steps/[stepId]/route');
      const res = await DELETE(makeRequest('DELETE'), {
        params: Promise.resolve({ id: 'seq-1', stepId: 'step-1' }),
      });
      expect(res.status).toBe(401);
    });
  });
});
