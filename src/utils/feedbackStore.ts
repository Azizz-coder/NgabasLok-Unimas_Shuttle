/**
 * Local-only rider feedback store for hackathon testing.
 *
 * Privacy rule: entries hold ONLY a rating, optional issue tags, an optional
 * short note, and an optional route/stop selection. No student/staff IDs,
 * emails, phone numbers, financial, or health data — and the note sanitizer
 * strips anything that looks like contact or identity info.
 */

export const FEEDBACK_STORAGE_KEY = 'ngabas_lok_feedback_v1';
export const FEEDBACK_NOTE_MAX_LENGTH = 240;
const MAX_ENTRIES = 500;

export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

export type FeedbackTag =
  | 'eta_accurate'
  | 'eta_wrong'
  | 'bus_full'
  | 'bus_late'
  | 'helpful_oku'
  | 'need_ramp'
  | 'clean_comfort'
  | 'ai_helpful'
  | 'ai_confusing';

export interface FeedbackEntry {
  rating: FeedbackRating;
  tags: FeedbackTag[];
  note: string;
  routeId: string | null;
  stopName: string | null;
  submittedAt: number;
}

const EMAIL_PATTERN = /[\w.+-]+@[\w-]+\.[\w.-]+/gi;
const PHONE_PATTERN = /(\+?6?01\d[-\s]?\d{3,4}[-\s]?\d{3,4})|\b\d{9,12}\b/g;
const ID_PATTERN = /\b\d{6,8}\b/g;

/**
 * Neutralizes accidental personal info in free-text notes: masks emails,
 * phone numbers, and long digit runs. Runs after a length clamp.
 */
export function sanitizeFeedbackNote(raw: string): string {
  return raw
    .slice(0, FEEDBACK_NOTE_MAX_LENGTH)
    .replace(EMAIL_PATTERN, '[redacted]')
    .replace(PHONE_PATTERN, '[redacted]')
    .replace(ID_PATTERN, '[redacted]')
    .trim();
}

export function createFeedbackEntry(input: {
  rating: FeedbackRating;
  tags: FeedbackTag[];
  note?: string;
  routeId?: string | null;
  stopName?: string | null;
  submittedAt?: number;
}): FeedbackEntry {
  return {
    rating: input.rating,
    tags: input.tags.slice(0, 5),
    note: sanitizeFeedbackNote(input.note ?? ''),
    routeId: typeof input.routeId === 'string' ? input.routeId : null,
    stopName: typeof input.stopName === 'string' ? input.stopName : null,
    submittedAt: input.submittedAt ?? Date.now(),
  };
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function loadFeedbackEntries(): FeedbackEntry[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is FeedbackEntry =>
        !!e &&
        typeof e === 'object' &&
        typeof (e as FeedbackEntry).rating === 'number' &&
        Array.isArray((e as FeedbackEntry).tags) &&
        typeof (e as FeedbackEntry).note === 'string',
    );
  } catch {
    return [];
  }
}

/** Persists entries (clamped to the most recent MAX_ENTRIES) and returns them. */
export function saveFeedbackEntry(entry: FeedbackEntry): FeedbackEntry[] {
  const next = [...loadFeedbackEntries(), entry].slice(-MAX_ENTRIES);
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / restricted iframe storage errors
    }
  }
  return next;
}

export function clearFeedbackEntries(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(FEEDBACK_STORAGE_KEY);
  } catch {
    // Ignore restricted iframe storage errors
  }
}

export function buildFeedbackSummary(entries: FeedbackEntry[]): {
  total: number;
  averageRating: number | null;
  tagCounts: Record<string, number>;
} {
  if (entries.length === 0) {
    return { total: 0, averageRating: null, tagCounts: {} };
  }
  const tagCounts: Record<string, number> = {};
  let ratingSum = 0;
  for (const entry of entries) {
    ratingSum += entry.rating;
    for (const tag of entry.tags) {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }
  }
  return {
    total: entries.length,
    averageRating: Math.round((ratingSum / entries.length) * 10) / 10,
    tagCounts,
  };
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildFeedbackCsv(entries: FeedbackEntry[]): string {
  const header = 'submittedAt,rating,tags,routeId,stopName,note';
  const rows = entries.map((e) =>
    [
      new Date(e.submittedAt).toISOString(),
      String(e.rating),
      csvEscape(e.tags.join('|')),
      csvEscape(e.routeId ?? ''),
      csvEscape(e.stopName ?? ''),
      csvEscape(e.note),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export function buildFeedbackJson(entries: FeedbackEntry[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      summary: buildFeedbackSummary(entries),
      entries,
    },
    null,
    2,
  );
}

/** Triggers a one-click browser download of the exported feedback file. */
export function downloadFeedbackFile(entries: FeedbackEntry[], format: 'csv' | 'json'): void {
  const content = format === 'csv' ? buildFeedbackCsv(entries) : buildFeedbackJson(entries);
  const mime = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ngabas-lok-feedback-${Date.now()}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
