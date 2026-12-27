import { describe, it, expect, vi, beforeEach } from 'vitest';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let videoRow: { data: unknown; error: unknown } = { data: { business_id: 'biz-1' }, error: null };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let transcriptRow: { data: unknown; error: unknown } = { data: { id: 't-1', video_id: 'video-1' }, error: null };
let deleteCalls: string[] = [];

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
              return videoRow;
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
        if (table === 'transcripts') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async single() {
              return transcriptRow;
            },
            delete() {
              return {
                eq(_col: string, id: string) {
                  deleteCalls.push(id);
                  return Promise.resolve({ data: null, error: null });
                },
              };
            },
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeRequest() {
  return new Request('https://ogmjbrands.com/api/videos/video-1/transcripts/t-1', { method: 'DELETE' });
}

describe('DELETE /api/videos/[id]/transcripts/[transcriptId]', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    videoRow = { data: { business_id: 'biz-1' }, error: null };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    transcriptRow = { data: { id: 't-1', video_id: 'video-1' }, error: null };
    deleteCalls = [];
  });

  it('deletes a translation', async () => {
    const { DELETE } = await import('@/app/api/videos/[id]/transcripts/[transcriptId]/route');
    const res = await DELETE(makeRequest(), { params: Promise.resolve({ id: 'video-1', transcriptId: 't-1' }) });
    expect(res.status).toBe(200);
    expect(deleteCalls).toEqual(['t-1']);
  });

  it('returns 404 when the transcript belongs to a different video', async () => {
    transcriptRow = { data: { id: 't-1', video_id: 'other-video' }, error: null };
    const { DELETE } = await import('@/app/api/videos/[id]/transcripts/[transcriptId]/route');
    const res = await DELETE(makeRequest(), { params: Promise.resolve({ id: 'video-1', transcriptId: 't-1' }) });
    expect(res.status).toBe(404);
    expect(deleteCalls).toHaveLength(0);
  });

  it('returns 404 when the video does not exist', async () => {
    videoRow = { data: null, error: { code: 'PGRST116' } };
    const { DELETE } = await import('@/app/api/videos/[id]/transcripts/[transcriptId]/route');
    const res = await DELETE(makeRequest(), { params: Promise.resolve({ id: 'missing', transcriptId: 't-1' }) });
    expect(res.status).toBe(404);
    expect(deleteCalls).toHaveLength(0);
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { DELETE } = await import('@/app/api/videos/[id]/transcripts/[transcriptId]/route');
    const res = await DELETE(makeRequest(), { params: Promise.resolve({ id: 'video-1', transcriptId: 't-1' }) });
    expect(res.status).toBe(403);
    expect(deleteCalls).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { DELETE } = await import('@/app/api/videos/[id]/transcripts/[transcriptId]/route');
    const res = await DELETE(makeRequest(), { params: Promise.resolve({ id: 'video-1', transcriptId: 't-1' }) });
    expect(res.status).toBe(401);
    expect(deleteCalls).toHaveLength(0);
  });
});
