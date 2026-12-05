import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFeedbackCsv,
  buildFeedbackJson,
  buildFeedbackSummary,
  createFeedbackEntry,
  sanitizeFeedbackNote,
  FEEDBACK_NOTE_MAX_LENGTH,
  type FeedbackEntry,
} from './feedbackStore';

test('sanitizeFeedbackNote masks emails, phone numbers, and long digit runs', () => {
  const dirty = 'Email aziee@siswa.unimas.my or call 012-345 6789, matric 123456';
  const clean = sanitizeFeedbackNote(dirty);
  assert.ok(!clean.includes('aziee@siswa.unimas.my'));
  assert.ok(!clean.includes('012-345 6789'));
  assert.ok(!clean.includes('123456'));
  assert.ok(clean.includes('[redacted]'));
});

test('sanitizeFeedbackNote keeps ordinary shuttle feedback text untouched', () => {
  const note = 'Bus arrived 5 mins early at Cempaka stop, AC was cold';
  assert.equal(sanitizeFeedbackNote(note), note);
});

test('sanitizeFeedbackNote clamps overly long notes to the max length', () => {
  const long = 'a'.repeat(FEEDBACK_NOTE_MAX_LENGTH + 100);
  assert.ok(sanitizeFeedbackNote(long).length <= FEEDBACK_NOTE_MAX_LENGTH);
});

test('createFeedbackEntry builds a minimal anonymous entry with defaults', () => {
  const entry = createFeedbackEntry({ rating: 4, tags: ['eta_accurate', 'ai_helpful'] });
  assert.equal(entry.rating, 4);
  assert.deepEqual(entry.tags, ['eta_accurate', 'ai_helpful']);
  assert.equal(entry.note, '');
  assert.equal(entry.routeId, null);
  assert.equal(entry.stopName, null);
  assert.ok(entry.submittedAt > 0);
});

test('buildFeedbackSummary computes total, average, and tag counts', () => {
  const entries: FeedbackEntry[] = [
    createFeedbackEntry({ rating: 5, tags: ['eta_accurate'], submittedAt: 1 }),
    createFeedbackEntry({ rating: 3, tags: ['eta_accurate', 'bus_full'], submittedAt: 2 }),
  ];
  const summary = buildFeedbackSummary(entries);
  assert.equal(summary.total, 2);
  assert.equal(summary.averageRating, 4);
  assert.deepEqual(summary.tagCounts, { eta_accurate: 2, bus_full: 1 });
});

test('buildFeedbackSummary handles the empty case', () => {
  const summary = buildFeedbackSummary([]);
  assert.equal(summary.total, 0);
  assert.equal(summary.averageRating, null);
  assert.deepEqual(summary.tagCounts, {});
});

test('buildFeedbackCsv includes header and all escaped fields', () => {
  const entries: FeedbackEntry[] = [
    createFeedbackEntry({
      rating: 2,
      tags: ['bus_late', 'need_ramp'],
      note: 'Ramp missing at FAB',
      routeId: 'route1',
      stopName: 'FAB',
      submittedAt: 1_700_000_000_000,
    }),
  ];
  const csv = buildFeedbackCsv(entries);
  assert.equal(csv.split('\n')[0], 'submittedAt,rating,tags,routeId,stopName,note');
  assert.ok(csv.includes('bus_late|need_ramp'));
  assert.ok(csv.includes('Ramp missing at FAB'));
});

test('buildFeedbackJson export includes summary and entries', () => {
  const entries: FeedbackEntry[] = [
    createFeedbackEntry({
      rating: 2,
      tags: ['bus_late'],
      submittedAt: 1_700_000_000_000,
    }),
  ];
  const parsed = JSON.parse(buildFeedbackJson(entries)) as {
    summary: { total: number };
    entries: FeedbackEntry[];
  };
  assert.equal(parsed.summary.total, 1);
  assert.equal(parsed.entries[0].rating, 2);
});
