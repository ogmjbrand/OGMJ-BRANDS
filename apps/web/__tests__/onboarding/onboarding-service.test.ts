import { describe, expect, it, vi, beforeEach } from 'vitest';

let getResult: { data: unknown; error: unknown } = {
  data: { id: 'ob-1', business_id: 'biz-1', current_step: 1, completed_steps: [], skipped_steps: [], is_complete: false },
  error: null,
};
let updateResult: { data: unknown; error: unknown } = {
  data: { id: 'ob-1', business_id: 'biz-1', current_step: 2, completed_steps: ['business_profile'], skipped_steps: [], is_complete: false },
  error: null,
};

let selectEqCalls: Array<[string, unknown]> = [];
let updateValues: any = null;
let updateEqCalls: Array<[string, unknown]> = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'onboarding_progress') throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          selectEqCalls.push([key, value]);
          return this;
        },
        async maybeSingle() {
          return getResult;
        },
        update(values: any) {
          updateValues = values;
          return {
            eq(key: string, value: unknown) {
              updateEqCalls.push([key, value]);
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
      };
    },
  }),
}));

import {
  getOnboardingProgress,
  completeOnboardingStep,
  skipOnboardingStep,
  undoOnboardingStep,
  dismissOnboarding,
  ONBOARDING_STEPS,
} from '@/lib/services/onboarding.service';

describe('onboarding.service', () => {
  beforeEach(() => {
    getResult = {
      data: { id: 'ob-1', business_id: 'biz-1', current_step: 1, completed_steps: [], skipped_steps: [], is_complete: false },
      error: null,
    };
    updateResult = {
      data: { id: 'ob-1', business_id: 'biz-1', current_step: 2, completed_steps: ['business_profile'], skipped_steps: [], is_complete: false },
      error: null,
    };
    selectEqCalls = [];
    updateValues = null;
    updateEqCalls = [];
  });

  describe('getOnboardingProgress', () => {
    it('scopes the read by business_id', async () => {
      const result = await getOnboardingProgress('biz-1');

      expect(result.success).toBe(true);
      expect(selectEqCalls).toEqual([['business_id', 'biz-1']]);
    });

    it('returns a failure when the query errors', async () => {
      getResult = { data: null, error: new Error('fetch failed') };

      const result = await getOnboardingProgress('biz-1');

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('fetch failed');
    });
  });

  describe('completeOnboardingStep', () => {
    it('adds the step to completed_steps and advances current_step, scoped by business_id', async () => {
      const result = await completeOnboardingStep('biz-1', 'business_profile');

      expect(result.success).toBe(true);
      expect(updateValues.completed_steps).toEqual(['business_profile']);
      expect(updateValues.skipped_steps).toEqual([]);
      expect(updateValues.current_step).toBe(2);
      expect(updateValues.is_complete).toBe(false);
      expect(updateEqCalls).toEqual([['business_id', 'biz-1']]);
    });

    it('marks is_complete and sets completed_at once every step is accounted for', async () => {
      getResult = {
        data: {
          id: 'ob-1',
          business_id: 'biz-1',
          completed_steps: ONBOARDING_STEPS.slice(0, -1).map((s) => s.key),
          skipped_steps: [],
        },
        error: null,
      };

      await completeOnboardingStep('biz-1', ONBOARDING_STEPS[ONBOARDING_STEPS.length - 1].key);

      expect(updateValues.is_complete).toBe(true);
      expect(typeof updateValues.completed_at).toBe('string');
    });
  });

  describe('skipOnboardingStep', () => {
    it('adds the step to skipped_steps, not completed_steps', async () => {
      await skipOnboardingStep('biz-1', 'invite_team');

      expect(updateValues.skipped_steps).toEqual(['invite_team']);
      expect(updateValues.completed_steps).toEqual([]);
    });
  });

  describe('undoOnboardingStep', () => {
    it('removes the step from both completed_steps and skipped_steps', async () => {
      getResult = {
        data: { id: 'ob-1', business_id: 'biz-1', completed_steps: ['business_profile'], skipped_steps: [] },
        error: null,
      };

      await undoOnboardingStep('biz-1', 'business_profile');

      expect(updateValues.completed_steps).toEqual([]);
      expect(updateValues.skipped_steps).toEqual([]);
      expect(updateValues.is_complete).toBe(false);
    });
  });

  describe('dismissOnboarding', () => {
    it('sets is_complete and completed_at, scoped by business_id', async () => {
      const result = await dismissOnboarding('biz-1');

      expect(result.success).toBe(true);
      expect(updateValues).toMatchObject({ is_complete: true });
      expect(typeof updateValues.completed_at).toBe('string');
      expect(updateEqCalls).toEqual([['business_id', 'biz-1']]);
    });

    it('returns a failure when the update errors', async () => {
      updateResult = { data: null, error: new Error('dismiss failed') };

      const result = await dismissOnboarding('biz-1');

      expect(result.success).toBe(false);
      expect(result.error?.message).toBe('dismiss failed');
    });
  });
});
