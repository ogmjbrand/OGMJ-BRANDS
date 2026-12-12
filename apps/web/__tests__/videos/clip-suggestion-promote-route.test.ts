import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let videoRow: Record<string, unknown> | null = { business_id: 'biz-1' };
let suggestionRow: Record<string, unknown> | null = {
  id: 'sug-1',
  video_id: 'video-1',
  title: 'The biggest secret',
  start_time: 10,
  end_time: 35,
};
let insertedClip: any = null;
let insertResult: { data: unknown; error: unknown } = { data: { id: 'clip-1' }, error: null };
let suggestionDeleteCalls: Array<[string, unknown]> = [];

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
            async single() {
              return suggestionRow ? { data: suggestionRow, error: null } : { data: null, error: { code: 'PGRST116' } };
            },
            delete() {
              return {
                eq(key: string, value: unknown) {
                  suggestionDeleteCalls.push([key, value]);
                  return this;
                },
                then(resolve: any) {
                  resolve({ error: null });
                },
              };
            },
          };
        }
        if (table === 'video_clips') {
          return {
            insert(values: any) {
              insertedClip = values;
              return {
                select() {
                  return this;
                },
                async single() {
                  return insertResult;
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
  return new NextRequest('https://ogmjbrands.com/api/videos/video-1/clip-suggestions/sug-1/promote', { method: 'POST' });
}

describe('POST /api/videos/[id]/clip-suggestions/[clipId]/promote', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    videoRow = { business_id: 'biz-1' };
    suggestionRow = { id: 'sug-1', video_id: 'video-1', title: 'The biggest secret', start_time: 10, end_time: 35 };
    insertedClip = null;
    insertResult = { data: { id: 'clip-1' }, error: null };
    suggestionDeleteCalls = [];
  });

  it('creates a real video_clips row from the suggestion and removes the suggestion', async () => {
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/[clipId]/promote/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'video-1', clipId: 'sug-1' }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(insertedClip).toMatchObject({
      business_id: 'biz-1',
      video_id: 'video-1',
      title: 'The biggest secret',
      start_time_seconds: 10,
      end_time_seconds: 35,
      status: 'pending',
    });
    expect(suggestionDeleteCalls).toEqual([['id', 'sug-1']]);
    expect(body.data.id).toBe('clip-1');
  });

  it('regression: a non-member gets 403 and nothing is inserted or deleted', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/[clipId]/promote/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'video-1', clipId: 'sug-1' }) });
    expect(res.status).toBe(403);
    expect(insertedClip).toBeNull();
    expect(suggestionDeleteCalls).toEqual([]);
  });

  it('404s when the suggestion does not exist and inserts nothing', async () => {
    suggestionRow = null;
    const { POST } = await import('@/app/api/videos/[id]/clip-suggestions/[clipId]/promote/route');
    const res = await POST(makeRequest(), { params: Promise.resolve({ id: 'video-1', clipId: 'missing' }) });
    expect(res.status).toBe(404);
    expect(insertedClip).toBeNull();
  });
});
