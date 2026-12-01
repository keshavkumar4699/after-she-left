import { isFirebaseConfigured } from '@/config/env';
import { toDayKey } from '@/domain/dates';
import { effectiveTier } from '@/domain/entitlements';
import { leagueFor, powerBreakdown, type LeagueId, type PathId } from '@/domain/progression';
import type { CoachMessage, MistakeCategory } from '@/domain/types';
import { liveValues, useStore } from '@/store/useStore';
import { callFunction, currentUser } from './firebase';

/**
 * Premium AI in the app: the panda coach, cards from notes, and voice dictation. Every call goes
 * through a Cloud Function (Claude Haiku 4.5) that checks Premium and the monthly quota again;
 * this file decides what the UI should do first and turns errors into plain words.
 */

export type AiFeature = 'coach' | 'cards' | 'dictation';

export type AiAccess =
  | { ok: true; mode: 'cloud' | 'preview' }
  | { ok: false; reason: 'premium' | 'sign-in' | 'unavailable'; message: string };

/** Can the user use Premium AI right now, and how? */
export function aiAccess(): AiAccess {
  const s = useStore.getState();
  if (effectiveTier(s.plan, Date.now()) === 'free') {
    return { ok: false, reason: 'premium', message: `${s.settings.pandaName || 'Bao'}'s AI powers are part of Premium.` };
  }
  if (!isFirebaseConfigured()) {
    // Development builds without a backend get clearly-labelled simulated answers.
    return __DEV__
      ? { ok: true, mode: 'preview' }
      : { ok: false, reason: 'unavailable', message: 'AI features are not available in this build.' };
  }
  if (!currentUser()) return { ok: false, reason: 'sign-in', message: 'Sign in so your AI requests stay linked to your plan.' };
  return { ok: true, mode: 'cloud' };
}

/** A message the user can act on, from any failure. */
export function aiErrorMessage(e: unknown): string {
  const err = e as { code?: string; message?: string };
  if (err?.code?.startsWith('functions/') && err.message && err.code !== 'functions/internal') return err.message;
  if (err?.code === 'functions/unavailable' || /network/i.test(err?.message ?? '')) return 'You seem to be offline. Try again when you are connected.';
  return 'Something went wrong. Nothing was counted against your plan.';
}

function remember(feature: AiFeature, remaining: unknown) {
  if (typeof remaining === 'number') useStore.getState().setAiRemaining(feature, remaining);
}

/* ---------------------------------------------------------------------------------------------
 * Coach
 * -------------------------------------------------------------------------------------------*/

interface CoachContext {
  pandaName: string;
  path: PathId | null;
  league: LeagueId;
  mood: string | null;
  habitsToday: string[];
  rules: string[];
  goal: string | null;
}

/** The compact context the coach sees: no stories, reasons or feelings beyond today's mood. */
export function coachContext(): CoachContext {
  const s = useStore.getState();
  const today = toDayKey();
  const logs = liveValues(s.habitLogs);
  const mistakes = liveValues(s.mistakes);
  const power = powerBreakdown({
    logs,
    checkins: liveValues(s.checkins),
    mistakes,
    prayers: liveValues(s.prayers),
    goals: liveValues(s.goals),
    cardStages: liveValues(s.cards).map((c) => c.review.stage),
  });
  const habitNames = new Map(liveValues(s.habits).map((h) => [h.id, h.name]));
  const goal = liveValues(s.goals).find((g) => g.status === 'active');
  return {
    pandaName: s.settings.pandaName || 'Bao',
    path: s.settings.path,
    league: leagueFor(power.total).league.id,
    mood: s.todayMood?.day === today ? s.todayMood.mood : null,
    habitsToday: logs
      .filter((l) => l.day === today)
      .map((l) => habitNames.get(l.habitId))
      .filter((n): n is string => !!n)
      .slice(0, 6),
    rules: mistakes
      .filter((m) => !m.paused && m.status !== 'archived')
      .sort((a, b) => b.severity - a.severity)
      .slice(0, 3)
      .map((m) => `If ${m.solution.ifThen.if}, then ${m.solution.ifThen.then}`.slice(0, 240)),
    goal: goal ? (goal.affirmation || goal.title).slice(0, 220) : null,
  };
}

export async function askCoach(history: CoachMessage[]): Promise<string> {
  const access = aiAccess();
  if (!access.ok) throw new Error(access.message);
  const messages = history.slice(-12).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
  // The conversation must start with the user.
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (access.mode === 'preview') return previewCoach(coachContext());
  const res = await callFunction<unknown, { reply: string; remaining: number }>('aiCoach', { messages, context: coachContext() });
  remember('coach', res.remaining);
  return res.reply;
}

function previewCoach(ctx: CoachContext): string {
  const rule = ctx.rules[0];
  return [
    'I hear you. That sounds heavy, and you came here instead of acting on it. That already counts.',
    rule ? `You wrote this rule for a moment like this: "${rule}."` : 'Name the feeling first. Then pick the smallest kind thing you can do for yourself.',
    'What is one small thing you can do in the next ten minutes?',
    '(Preview reply. Connect Firebase to talk to the real coach.)',
  ].join('\n\n');
}

/* ---------------------------------------------------------------------------------------------
 * Notes → cards
 * -------------------------------------------------------------------------------------------*/

export type NotesSource =
  | { kind: 'text'; text: string }
  | { kind: 'image'; mediaType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }
  | { kind: 'pdf'; data: string };

export interface CardDraft {
  front: string;
  back: string;
}

export async function makeCards(source: NotesSource, title?: string): Promise<{ deckTitle: string; cards: CardDraft[] }> {
  const access = aiAccess();
  if (!access.ok) throw new Error(access.message);
  if (access.mode === 'preview') return previewCards(source, title);
  const res = await callFunction<unknown, { deckTitle: string; cards: CardDraft[]; remaining: number }>('aiCardsFromNotes', { source, title });
  remember('cards', res.remaining);
  return { deckTitle: res.deckTitle, cards: res.cards };
}

function previewCards(source: NotesSource, title?: string): { deckTitle: string; cards: CardDraft[] } {
  if (source.kind === 'text') {
    const sentences = source.text.match(/[^.!?\n]+[.!?]?/g)?.map((s) => s.trim()).filter((s) => s.split(' ').length >= 4) ?? [];
    return {
      deckTitle: title || 'My notes (preview)',
      cards: sentences.slice(0, 8).map((s) => ({ front: `Complete: "${s.split(' ').slice(0, 4).join(' ')}…"`, back: s })),
    };
  }
  return {
    deckTitle: title || 'Sample cards (preview)',
    cards: [
      { front: 'What do I do when I feel lonely late at night?', back: 'Call my brother or write three lines in my journal.' },
      { front: 'What is the 24-hour rule?', back: 'Wait a full day before any purchase over $50.' },
      { front: 'What does "never miss twice" mean?', back: 'Missing once is human; the second miss starts a new habit.' },
    ],
  };
}

/* ---------------------------------------------------------------------------------------------
 * Voice dictation
 * -------------------------------------------------------------------------------------------*/

export interface LessonDraft {
  title: string;
  story: string;
  why: string;
  ifCue: string;
  thenAction: string;
  dont: string;
  category: MistakeCategory;
  emotions: string[];
}

export async function dictationToLesson(transcript: string): Promise<LessonDraft> {
  const access = aiAccess();
  if (!access.ok) throw new Error(access.message);
  if (access.mode === 'preview') {
    return {
      title: transcript.split(/\s+/).slice(0, 6).join(' '),
      story: transcript,
      why: '',
      ifCue: '',
      thenAction: '',
      dont: '',
      category: 'other',
      emotions: [],
    };
  }
  const res = await callFunction<unknown, { lesson: LessonDraft; remaining: number }>('aiStructureDictation', { transcript, kind: 'lesson' });
  remember('dictation', res.remaining);
  return res.lesson;
}

export async function tidyDictation(transcript: string): Promise<string> {
  const access = aiAccess();
  if (!access.ok) throw new Error(access.message);
  if (access.mode === 'preview') return transcript.charAt(0).toUpperCase() + transcript.slice(1);
  const res = await callFunction<unknown, { text: string; remaining: number }>('aiStructureDictation', { transcript, kind: 'tidy' });
  remember('dictation', res.remaining);
  return res.text;
}
