import { describe, expect, it } from 'vitest';
import { suggestClipsFromTranscript } from '@/lib/video/clip-suggestions';

describe('suggestClipsFromTranscript', () => {
  it('returns an empty array for no segments', () => {
    expect(suggestClipsFromTranscript([])).toEqual([]);
  });

  it('skips windows shorter than the minimum clip duration', () => {
    const segments = [{ start: 0, end: 5, text: 'Too short to be a clip.' }];
    expect(suggestClipsFromTranscript(segments)).toEqual([]);
  });

  it('scores a window containing hook words and punctuation higher than a plain one', () => {
    const segments = [
      { start: 0, end: 20, text: 'This is a pretty normal sentence about the weather today.' },
      { start: 25, end: 45, text: 'Here is the biggest secret nobody tells you! Why does everyone avoid this?' },
    ];
    const results = suggestClipsFromTranscript(segments, 5);
    expect(results.length).toBeGreaterThan(0);
    // The hook-word/punctuation-heavy window should outrank the plain one.
    const titles = results.map((r) => r.title);
    expect(titles[0]).toContain('biggest secret');
  });

  it('regression: never returns overlapping windows', () => {
    const segments = Array.from({ length: 20 }, (_, i) => ({
      start: i * 10,
      end: i * 10 + 10,
      text: `Segment ${i} talks about why this matters and the secret nobody shares!`,
    }));
    const results = suggestClipsFromTranscript(segments, 10);
    for (let i = 0; i < results.length; i++) {
      for (let j = i + 1; j < results.length; j++) {
        const overlap = results[i].start_time < results[j].end_time && results[i].end_time > results[j].start_time;
        expect(overlap).toBe(false);
      }
    }
  });

  it('caps the number of suggestions at maxSuggestions', () => {
    const segments = Array.from({ length: 30 }, (_, i) => ({
      start: i * 30,
      end: i * 30 + 25,
      text: `Segment ${i} shares the biggest secret and warns you never to avoid this!`,
    }));
    const results = suggestClipsFromTranscript(segments, 3);
    expect(results.length).toBeLessThanOrEqual(3);
  });
});
