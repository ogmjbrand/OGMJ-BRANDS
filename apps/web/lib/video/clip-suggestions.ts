/**
 * Pure heuristic scoring of transcript segments into candidate highlight
 * clips. No network calls -- takes the `{start, end, text}[]` segments
 * already produced by lib/video/transcription-provider.ts and scores each
 * sliding window of segments on three cheap signals: a hook-word count, a
 * target-duration fit (highlight clips read best around 15-45s), and
 * question/exclamation punctuation (often marks an attention-grabbing
 * moment in a transcript). No ML call, just a fast first pass a human can
 * accept, tweak, or ignore.
 */

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface ClipSuggestion {
  title: string;
  start_time: number;
  end_time: number;
  score: number;
}

const HOOK_WORDS = [
  'secret', 'mistake', 'never', 'always', 'biggest', 'proven', 'truth',
  'warning', 'shocking', 'nobody', 'everyone', 'free', 'fastest', 'easiest',
  'avoid', 'stop', 'why', 'how to', 'results', 'change',
];

const MIN_CLIP_SECONDS = 12;
const MAX_CLIP_SECONDS = 50;
const TARGET_CLIP_SECONDS = 25;

function scoreText(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const word of HOOK_WORDS) {
    if (lower.includes(word)) score += 2;
  }
  score += (text.match(/[!?]/g) || []).length * 1.5;
  return score;
}

/**
 * Groups consecutive segments into windows close to TARGET_CLIP_SECONDS,
 * scores each window, and returns the top `maxSuggestions` non-overlapping
 * windows sorted by score descending. Deterministic given the same input.
 */
export function suggestClipsFromTranscript(
  segments: TranscriptSegment[],
  maxSuggestions = 5
): ClipSuggestion[] {
  if (!Array.isArray(segments) || segments.length === 0) return [];

  const windows: ClipSuggestion[] = [];
  for (let i = 0; i < segments.length; i++) {
    let text = segments[i].text;
    const start = segments[i].start;
    let end = segments[i].end;
    let j = i;
    while (end - start < TARGET_CLIP_SECONDS && j + 1 < segments.length) {
      j++;
      end = segments[j].end;
      text += ' ' + segments[j].text;
    }
    const duration = end - start;
    if (duration < MIN_CLIP_SECONDS || duration > MAX_CLIP_SECONDS) continue;

    const durationFit = 1 - Math.abs(duration - TARGET_CLIP_SECONDS) / TARGET_CLIP_SECONDS;
    const score = scoreText(text) + durationFit * 2;

    windows.push({
      title: text.trim().slice(0, 80) || 'Untitled moment',
      start_time: Number(start.toFixed(2)),
      end_time: Number(end.toFixed(2)),
      score: Number(score.toFixed(2)),
    });
  }

  windows.sort((a, b) => b.score - a.score);

  // Greedily keep highest-scoring windows that don't overlap an
  // already-picked one, so suggestions don't cluster on the same moment.
  const picked: ClipSuggestion[] = [];
  for (const candidate of windows) {
    const overlaps = picked.some(
      (p) => candidate.start_time < p.end_time && candidate.end_time > p.start_time
    );
    if (!overlaps) picked.push(candidate);
    if (picked.length >= maxSuggestions) break;
  }

  return picked;
}
