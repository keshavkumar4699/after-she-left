import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CardsRequestSchema, CoachRequestSchema, countPdfPages, DictationRequestSchema, toCards, toLesson } from './ai/schemas';
import { aiMonthlyLimit, monthKey, nextAiUsage } from './plans';

test('monthly AI quota: Premium only, resets each month, never leaks counts across months', () => {
  assert.equal(aiMonthlyLimit('free', 'coach'), 0);
  assert.equal(aiMonthlyLimit('trial', 'cards'), 30);
  assert.equal(aiMonthlyLimit('premium', 'dictation'), 150);
  assert.equal(monthKey(Date.UTC(2026, 11, 31, 23, 59)), '2026-12');

  assert.deepEqual(nextAiUsage(undefined, 'coach', '2026-12', 0), { ok: false, reason: 'premium' });
  assert.equal(aiMonthlyLimit('premium', 'coach'), 250);
  const first = nextAiUsage(undefined, 'coach', '2026-12', 250);
  assert.deepEqual(first, { ok: true, next: { month: '2026-12', coach: 1, cards: 0, dictation: 0 }, remaining: 249 });
  assert.deepEqual(nextAiUsage({ month: '2026-12', coach: 250 }, 'coach', '2026-12', 250), { ok: false, reason: 'quota' });
  // A new month starts every counter at zero.
  const rolled = nextAiUsage({ month: '2026-11', coach: 250, cards: 30, dictation: 9 }, 'cards', '2026-12', 30);
  assert.deepEqual(rolled, { ok: true, next: { month: '2026-12', coach: 0, cards: 1, dictation: 0 }, remaining: 29 });
});

test('coach requests are capped and must end with the user', () => {
  const ctx = { pandaName: 'Bao', path: 'monk', league: 'iron', habitsToday: [], rules: [] };
  assert.equal(CoachRequestSchema.safeParse({ messages: [{ role: 'user', text: 'I want to text her' }], context: ctx }).success, true);
  assert.equal(CoachRequestSchema.safeParse({ messages: [{ role: 'assistant', text: 'Hi' }], context: ctx }).success, false);
  const long = Array.from({ length: 13 }, () => ({ role: 'user', text: 'x' }));
  assert.equal(CoachRequestSchema.safeParse({ messages: long, context: ctx }).success, false);
  assert.equal(CoachRequestSchema.safeParse({ messages: [{ role: 'user', text: 'y'.repeat(2001) }], context: ctx }).success, false);
});

test('note uploads: size limits and PDF page counting', () => {
  assert.equal(CardsRequestSchema.safeParse({ source: { kind: 'text', text: 'too short' } }).success, false);
  assert.equal(CardsRequestSchema.safeParse({ source: { kind: 'image', mediaType: 'image/gif', data: 'a'.repeat(200) } }).success, false);
  assert.equal(CardsRequestSchema.safeParse({ source: { kind: 'pdf', data: 'a'.repeat(5_000_001) } }).success, false);

  const pdf = (pages: number) =>
    Buffer.from(`%PDF-1.4\n1 0 obj << /Type /Pages /Count ${pages} >>\n${'<< /Type /Page /Parent 1 0 R >>\n'.repeat(pages)}%%EOF`).toString('base64');
  assert.equal(countPdfPages(pdf(3)), 3);
  assert.equal(countPdfPages(pdf(7)), 7);
  assert.equal(countPdfPages(Buffer.from('not a pdf /Type /Page').toString('base64')), 0);
});

test('cards and lessons are cleaned up before reaching the app', () => {
  const cards = toCards({
    deckTitle: '  Money   rules ',
    cards: [
      { front: 'When I want to buy on impulse, what do I do?', back: 'Wait 24 hours.' },
      { front: 'when I want to buy on impulse, what do I do?', back: 'Duplicate' },
      { front: '', back: 'Empty front' },
    ],
  });
  assert.equal(cards.deckTitle, 'Money rules');
  assert.equal(cards.cards.length, 1);

  const lesson = toLesson({
    title: 'Texted her at 2 AM.',
    whatHappened: 'I texted her.',
    why: 'Lonely.',
    ifCue: 'If I feel lonely late at night.',
    thenAction: 'Then Call my brother.',
    dont: "Don't text her.",
    category: 'relationships',
    emotions: ['lonely', 'not-an-emotion', 'tired'],
  });
  assert.equal(lesson.title, 'Texted her at 2 AM');
  assert.equal(lesson.ifCue, 'I feel lonely late at night');
  assert.equal(lesson.thenAction, 'call my brother');
  assert.deepEqual(lesson.emotions, ['lonely', 'tired']);
  assert.equal(DictationRequestSchema.safeParse({ transcript: 'short', kind: 'lesson' }).success, false);
});
