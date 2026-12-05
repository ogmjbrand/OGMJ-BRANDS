/**
 * OGMJ BRANDS — Email Sequence Steps Service
 */

import type { APIResponse } from '../types';
import type { EmailSequenceStep } from '../types/database';

export interface CreateSequenceStepInput {
  subject: string;
  html_body: string;
  text_body?: string;
  name?: string;
  preview_text?: string;
  delay_days?: number;
  delay_hours?: number;
  send_time?: string;
}

export interface UpdateSequenceStepInput {
  subject?: string;
  html_body?: string;
  text_body?: string;
  name?: string;
  preview_text?: string;
  delay_days?: number;
  delay_hours?: number;
  send_time?: string;
  position?: number;
}

async function parseResponse<T>(response: Response): Promise<APIResponse<T>> {
  const result = await response.json();

  if (!response.ok) {
    return {
      success: false,
      error: {
        message: result.error || 'Request failed',
        code: response.status.toString(),
      },
      timestamp: new Date().toISOString(),
    };
  }

  return {
    success: true,
    data: result.data,
    timestamp: new Date().toISOString(),
  };
}

function networkError<T>(error: unknown): APIResponse<T> {
  return {
    success: false,
    error: {
      message: error instanceof Error ? error.message : 'An error occurred',
      code: 'NETWORK_ERROR',
    },
    timestamp: new Date().toISOString(),
  };
}

export async function getSequenceSteps(sequenceId: string): Promise<APIResponse<EmailSequenceStep[]>> {
  try {
    const response = await fetch(`/api/sequences/${sequenceId}/steps`);
    return parseResponse(response);
  } catch (error) {
    return networkError(error);
  }
}

export async function createSequenceStep(
  sequenceId: string,
  input: CreateSequenceStepInput
): Promise<APIResponse<EmailSequenceStep>> {
  try {
    const response = await fetch(`/api/sequences/${sequenceId}/steps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse(response);
  } catch (error) {
    return networkError(error);
  }
}

export async function updateSequenceStep(
  sequenceId: string,
  stepId: string,
  input: UpdateSequenceStepInput
): Promise<APIResponse<EmailSequenceStep>> {
  try {
    const response = await fetch(`/api/sequences/${sequenceId}/steps/${stepId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parseResponse(response);
  } catch (error) {
    return networkError(error);
  }
}

export async function deleteSequenceStep(
  sequenceId: string,
  stepId: string
): Promise<APIResponse<{ message: string }>> {
  try {
    const response = await fetch(`/api/sequences/${sequenceId}/steps/${stepId}`, {
      method: 'DELETE',
    });
    return parseResponse(response);
  } catch (error) {
    return networkError(error);
  }
}

/** Swaps the position of two adjacent steps -- used for the move up/down controls. */
export async function swapSequenceStepPositions(
  sequenceId: string,
  stepA: { id: string; position: number },
  stepB: { id: string; position: number }
): Promise<APIResponse<{ message: string }>> {
  const [resultA, resultB] = await Promise.all([
    updateSequenceStep(sequenceId, stepA.id, { position: stepB.position }),
    updateSequenceStep(sequenceId, stepB.id, { position: stepA.position }),
  ]);

  if (!resultA.success) return { success: false, error: resultA.error, timestamp: resultA.timestamp };
  if (!resultB.success) return { success: false, error: resultB.error, timestamp: resultB.timestamp };

  return { success: true, data: { message: 'Positions swapped' }, timestamp: new Date().toISOString() };
}
