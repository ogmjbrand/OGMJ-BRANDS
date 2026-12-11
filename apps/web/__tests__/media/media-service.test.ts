import { describe, expect, it, vi, beforeEach } from 'vitest';

let mediaRows: any[] = [
  { id: 'media-1', business_id: 'biz-1', name: 'Logo', file_url: 'https://cdn.example.com/logo.png', folder: 'general', created_at: '2026-01-01T00:00:00Z' },
];
let eqCalls: Array<[string, unknown]> = [];
let ilikeCalls: Array<[string, unknown]> = [];
let limitCalls: number[] = [];
let insertedValues: any = null;
let updatedValues: { values: any; eqCalls: Array<[string, unknown]> } | null = null;
let deletedEqCalls: Array<[string, unknown]> = [];
let currentUser: { id: string } | null = { id: 'user-1' };

vi.mock('@/lib/auth', () => ({
  getCurrentUser: () => Promise.resolve(currentUser),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from(table: string) {
      if (table !== 'media') throw new Error(`unexpected table ${table}`);
      const builder: any = {
        select() {
          return builder;
        },
        order() {
          return builder;
        },
        eq(col: string, val: unknown) {
          eqCalls.push([col, val]);
          return builder;
        },
        ilike(col: string, val: unknown) {
          ilikeCalls.push([col, val]);
          return builder;
        },
        limit(n: number) {
          limitCalls.push(n);
          return Promise.resolve({ data: mediaRows, error: null });
        },
        insert(values: any) {
          insertedValues = values;
          return {
            select() {
              return this;
            },
            async single() {
              return { data: { id: 'media-new', ...values }, error: null };
            },
          };
        },
        update(values: any) {
          updatedValues = { values, eqCalls: [] };
          return {
            eq(col: string, val: unknown) {
              updatedValues!.eqCalls.push([col, val]);
              return this;
            },
            select() {
              return this;
            },
            async single() {
              return { data: { ...mediaRows[0], ...values }, error: null };
            },
          };
        },
        delete() {
          return {
            eq(col: string, val: unknown) {
              deletedEqCalls.push([col, val]);
              return this;
            },
            then(resolve: any) {
              resolve({ error: null });
            },
          };
        },
      };
      return builder;
    },
  }),
}));

import { listMedia, addMediaByUrl, updateMedia, deleteMedia } from '@/lib/services/media.service';

describe('media.service', () => {
  beforeEach(() => {
    eqCalls = [];
    ilikeCalls = [];
    limitCalls = [];
    insertedValues = null;
    updatedValues = null;
    deletedEqCalls = [];
    currentUser = { id: 'user-1' };
    mediaRows = [
      { id: 'media-1', business_id: 'biz-1', name: 'Logo', file_url: 'https://cdn.example.com/logo.png', folder: 'general', created_at: '2026-01-01T00:00:00Z' },
    ];
  });

  it('lists media scoped to the business', async () => {
    const result = await listMedia('biz-1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(eqCalls).toEqual([['business_id', 'biz-1']]);
    expect(limitCalls).toEqual([500]);
  });

  it('applies folder and search filters', async () => {
    await listMedia('biz-1', { folder: 'logos', search: 'brand' });
    expect(eqCalls).toEqual([
      ['business_id', 'biz-1'],
      ['folder', 'logos'],
    ]);
    expect(ilikeCalls).toEqual([['name', '%brand%']]);
  });

  it('adds media by URL, defaulting folder to "general" and stamping uploaded_by from the current user', async () => {
    const result = await addMediaByUrl('biz-1', { name: 'Logo', fileUrl: 'https://cdn.example.com/logo.png' });
    expect(result.success).toBe(true);
    expect(insertedValues).toMatchObject({
      business_id: 'biz-1',
      uploaded_by: 'user-1',
      name: 'Logo',
      file_path: 'https://cdn.example.com/logo.png',
      file_url: 'https://cdn.example.com/logo.png',
      folder: 'general',
    });
  });

  it('REGRESSION: update scopes by id AND business_id', async () => {
    await updateMedia('biz-1', 'media-1', { name: 'New name' });
    expect(updatedValues?.values).toEqual({ name: 'New name' });
    expect(updatedValues?.eqCalls).toEqual([
      ['id', 'media-1'],
      ['business_id', 'biz-1'],
    ]);
  });

  it('REGRESSION: delete scopes by id AND business_id', async () => {
    await deleteMedia('biz-1', 'media-1');
    expect(deletedEqCalls).toEqual([
      ['id', 'media-1'],
      ['business_id', 'biz-1'],
    ]);
  });
});
