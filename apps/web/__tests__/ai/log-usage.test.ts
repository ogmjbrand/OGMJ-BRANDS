import { describe, it, expect, vi, beforeEach } from 'vitest';

let insertedValues: Record<string, unknown>[] = [];
let insertError: { message: string } | null = null;
let createServerClientShouldThrow = false;

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () => {
    if (createServerClientShouldThrow) {
      return Promise.reject(new Error('connection failed'));
    }
    return Promise.resolve({
      from: (table: string) => ({
        insert: (values: Record<string, unknown>) => {
          insertedValues.push(values);
          return Promise.resolve({ error: insertError, table });
        },
      }),
    });
  },
}));

describe('logAIUsage', () => {
  beforeEach(() => {
    insertedValues = [];
    insertError = null;
    createServerClientShouldThrow = false;
  });

  it('inserts a row into ai_logs with the given usage', async () => {
    const { logAIUsage } = await import('@/lib/ai/log-usage');

    await logAIUsage({
      businessId: 'biz-1',
      userId: 'user-1',
      feature: 'ai:generate:ads',
      promptTokens: 120,
      responseTokens: 45,
      model: 'claude-test',
      result: 'ads',
    });

    expect(insertedValues).toHaveLength(1);
    expect(insertedValues[0]).toMatchObject({
      business_id: 'biz-1',
      user_id: 'user-1',
      feature: 'ai:generate:ads',
      prompt_tokens: 120,
      response_tokens: 45,
      model: 'claude-test',
      result: 'ads',
    });
  });

  it('defaults optional fields when not given', async () => {
    const { logAIUsage } = await import('@/lib/ai/log-usage');

    await logAIUsage({ businessId: 'biz-1', feature: 'ai:chat' });

    expect(insertedValues[0]).toMatchObject({
      business_id: 'biz-1',
      user_id: null,
      feature: 'ai:chat',
      prompt_tokens: 0,
      response_tokens: 0,
      result: null,
      metadata: {},
    });
  });

  it('never throws when the insert itself returns an error', async () => {
    insertError = { message: 'permission denied' };
    const { logAIUsage } = await import('@/lib/ai/log-usage');

    await expect(
      logAIUsage({ businessId: 'biz-1', feature: 'ai:chat', promptTokens: 1, responseTokens: 1 })
    ).resolves.toBeUndefined();
  });

  it('never throws when creating the client itself fails', async () => {
    createServerClientShouldThrow = true;
    const { logAIUsage } = await import('@/lib/ai/log-usage');

    await expect(
      logAIUsage({ businessId: 'biz-1', feature: 'ai:chat' })
    ).resolves.toBeUndefined();
    expect(insertedValues).toHaveLength(0);
  });
});
