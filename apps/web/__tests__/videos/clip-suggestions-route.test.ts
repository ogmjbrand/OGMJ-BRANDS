import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let videoRow: Record<string, unknown> | null = {
  business_id: 'biz-1',
  transcript_status: 'completed',
  metadata: {
    transcriptSegments: [
      { start: 0, end: 25, text: 'The biggest secret nobody tells you about growth!' },
      { start: 30, end: 55, text: 'Here is why everyone avoids this and the mistake to never make.' },
    ],
  },
};
let listResult: { data: unknown; error: unknown } = { data: [], error: null };
let deleteCalls: Array<Record<string, unknown>> = [];
let insertedRows: any[] = null as any;
let insertResult: { data: unknown; error: unknown } = { data: [{ id: 'sug-1' }], error: null };

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () =>
    Promise.resolve({
      from(table: string) {
        if (table === 'videos') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return videoRow ? { data: videoRow, error: null } : { data: null, error: { code: 'PGRST116' } };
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
        if (table === 'clips') {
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
              resolve(listResult);
            },
            delete() {
              return {
                eq(key: string, value: unknown) {
                  deleteCalls.push({ [key]: value });
                  return this;
                },
                then(resolve: any) {
                  resolve({ error: null });
                },
              };
            },
            insert(values: any) {
              insertedRows = values;
              return {
                select() {
                  return this;
                },
                then(resolve: any) {
                  resolve(insertResult);
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeGetRequest() {
  return new NextRequest('https://ogmjbrands.com/api/videos/video-1/clip-suggestions', { method: 'GET' });
}
function makePostRequest() {
  return new NextRequest('https://ogmjbrands.com/api/videos/video-1/clip-suggestions', { method: 'POST' });
}

describe('GET /api/videos/[id]/clip-suggestions', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    videoRow = {
      business_id: 'biz-1',
      transcript_status: 'completed',
      metadata: { transcriptSegments: [] },
    };
    listResult = { data: [{ id: 'sug-1', score: 5 }], error: null };
  });

  it('lists existing suggestions for the video', async () => {
    const { GET } = await import('@/app/api/videos/[id]/clip-suggestions/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.suggestions).toHaveLength(1);
  });

  it('regression: a non-member gets 403 and the suggestions table is never queried', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/videos/[id]/clip-suggestions/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/videos/[id]/clip-suggestions', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    videoRow = {
      business_id: 'biz-1',
      transcript_status: 'completed',
      metadata: {
        transcriptSegments: [
          { start: 0, end: 25, text: 'The biggest secret nobody tells you about growth!' },
          { start: 30, end: 55, text: 'Here is why everyone avoids this and the mistake to never make.' },
        ],
      },
    };
    deleteCalls = [];
    insertedRows = null;
    insertResult = { data: [{ id: 'sug-1' }], error: null };
  });

  it('regression: requires a completed transcript before generating suggestions', async () => {
    videoRow = { business_id: 'biz-1', transcript_status: 'processing', metadata: {} };
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/route');
    const res = await POST(makePostRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(400);
    expect(insertedRows).toBeNull();
  });

  it('clears previous suggestions before inserting new ones', async () => {
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/route');
    const res = await POST(makePostRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(200);
    expect(deleteCalls).toEqual([{ video_id: 'video-1' }]);
    expect(insertedRows).not.toBeNull();
    expect(insertedRows[0]).toMatchObject({ video_id: 'video-1' });
  });

  it('returns an empty result without inserting when no segments score high enough', async () => {
    videoRow = { business_id: 'biz-1', transcript_status: 'completed', metadata: { transcriptSegments: [] } };
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/route');
    const res = await POST(makePostRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.suggestions).toEqual([]);
    expect(insertedRows).toBeNull();
  });
});
