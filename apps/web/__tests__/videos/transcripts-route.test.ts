import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let currentUser: { id: string; email: string } | null = { id: 'user-1', email: 'user@example.com' };
let videoRow: { data: unknown; error: unknown } = { data: { business_id: 'biz-1', transcription: 'Hello world, this is the video.' }, error: null };
let accessCheckResult: { data: unknown; error: unknown } = { data: { role: 'owner' }, error: null };
let transcriptRows: any[] = [];
let insertedRows: any[] = [];
let insertResult: { data: unknown; error: unknown } = { data: null, error: null };
let usageLimitResponse: Response | null = null;
let aiConfigured = true;
let translatedText = 'Hola mundo, este es el video.';

vi.mock('@/lib/auth.server', () => ({
  getCurrentUserServer: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/ai/usage-limits', () => ({
  enforceAIUsageLimit: () => Promise.resolve(usageLimitResponse),
}));

vi.mock('@/lib/ai/anthropic', () => ({
  AI_MODEL: 'claude-test',
  isAIConfigured: () => aiConfigured,
  getAnthropicClient: () => ({
    messages: {
      create: async () => ({
        content: [{ type: 'text', text: translatedText }],
      }),
    },
  }),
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
            order() {
              return Promise.resolve({ data: transcriptRows, error: null });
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
          };
        }
        throw new Error(`unexpected table ${table}`);
      },
    }),
}));

function makeGetRequest() {
  return new NextRequest('https://ogmjbrands.com/api/videos/video-1/transcripts');
}

function makePostRequest(body: Record<string, unknown>) {
  return new NextRequest('https://ogmjbrands.com/api/videos/video-1/transcripts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('GET /api/videos/[id]/transcripts', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    videoRow = { data: { business_id: 'biz-1', transcription: 'Hello world, this is the video.' }, error: null };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    transcriptRows = [];
  });

  it('lists a video\'s saved translations', async () => {
    transcriptRows = [
      { id: 't-1', video_id: 'video-1', language: 'Spanish', content: 'Hola mundo', created_at: '2026-01-01T00:00:00Z' },
    ];
    const { GET } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ language: 'Spanish', content: 'Hola mundo' });
  });

  it('returns 404 when the video does not exist', async () => {
    videoRow = { data: null, error: { code: 'PGRST116' } };
    const { GET } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { GET } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { GET } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await GET(makeGetRequest(), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/videos/[id]/transcripts', () => {
  beforeEach(() => {
    currentUser = { id: 'user-1', email: 'user@example.com' };
    videoRow = { data: { business_id: 'biz-1', transcription: 'Hello world, this is the video.' }, error: null };
    accessCheckResult = { data: { role: 'owner' }, error: null };
    insertedRows = [];
    usageLimitResponse = null;
    aiConfigured = true;
    translatedText = 'Hola mundo, este es el video.';
    insertResult = {
      data: { id: 't-1', video_id: 'video-1', language: 'Spanish', content: translatedText, created_at: '2026-01-01T00:00:00Z' },
      error: null,
    };
  });

  it('translates the primary transcript and saves it', async () => {
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({ video_id: 'video-1', language: 'Spanish', content: translatedText });
    expect(body.data.language).toBe('Spanish');
  });

  it('returns 400 when language is missing', async () => {
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({}), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 400 when the video has no transcript yet', async () => {
    videoRow = { data: { business_id: 'biz-1', transcription: null }, error: null };
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(400);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 503 when AI is not configured', async () => {
    aiConfigured = false;
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(503);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns the usage-limit response and never calls AI when the limit is hit', async () => {
    usageLimitResponse = new Response(JSON.stringify({ error: 'Rate limit exceeded' }), { status: 429 });
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(429);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 403 for a non-business-member', async () => {
    accessCheckResult = { data: null, error: null };
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(403);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 404 when the video does not exist', async () => {
    videoRow = { data: null, error: { code: 'PGRST116' } };
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'missing' }) });
    expect(res.status).toBe(404);
    expect(insertedRows).toHaveLength(0);
  });

  it('returns 401 when unauthenticated', async () => {
    currentUser = null;
    const { POST } = await import('@/app/api/videos/[id]/transcripts/route');
    const res = await POST(makePostRequest({ language: 'Spanish' }), { params: Promise.resolve({ id: 'video-1' }) });
    expect(res.status).toBe(401);
    expect(insertedRows).toHaveLength(0);
  });
});
