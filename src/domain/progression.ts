import { addDays, diffDays } from './dates';
import type { Checkin, DayKey, Goal, HabitLog, Mistake, Prayer } from './types';

/**
 * Progression: the panda grows because you take care of yourself.
 *
 * Power is derived from the records (never stored as a counter), so it can't drift, double
 * count, or desync between devices: un-checking a habit simply lowers it again. Power decides
 * the league (the panda's armor); the chosen path decides its abilities and voice.
 */

export type PathId = 'warrior' | 'mage' | 'monk' | 'ranger';
export type LeagueId = 'iron' | 'silver' | 'gold' | 'platinum' | 'diamond';

/** Points per action. Honesty earns power too: checking in after a slip is still showing up. */
export const POWER = {
  habitDone: 10,
  avoided: 15,
  honestCheckin: 5,
  lessonRecorded: 20,
  reviewStage: 5,
  prayerDay: 5,
  milestone: 25,
  cardStage: 2,
} as const;

export interface PowerInput {
  logs: HabitLog[];
  checkins: Checkin[];
  mistakes: Mistake[];
  prayers: Prayer[];
  goals: Goal[];
  /** Spaced-review stages of study cards (made from notes). */
  cardStages?: number[];
}

export interface PowerBreakdown {
  total: number;
  habits: number;
  checkins: number;
  lessons: number;
  reviews: number;
  prayers: number;
  milestones: number;
  cards: number;
}

const live = <T extends { deletedAt?: number | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt);

export function powerBreakdown(input: PowerInput): PowerBreakdown {
  const habits = live(input.logs).filter((l) => l.status === 'done').length * POWER.habitDone;
  const checkins = live(input.checkins).reduce(
    (sum, c) => sum + (c.outcome === 'avoided' ? POWER.avoided : POWER.honestCheckin),
    0,
  );
  const mistakes = live(input.mistakes);
  const lessons = mistakes.length * POWER.lessonRecorded;
  const reviews = mistakes.reduce((sum, m) => sum + m.review.stage, 0) * POWER.reviewStage;
  const prayers = live(input.prayers).length * POWER.prayerDay;
  const milestones =
    live(input.goals).reduce((sum, g) => sum + g.milestones.filter((m) => m.done).length, 0) * POWER.milestone;
  const cards = (input.cardStages ?? []).reduce((sum, s) => sum + s, 0) * POWER.cardStage;
  return {
    total: habits + checkins + lessons + reviews + prayers + milestones + cards,
    habits,
    checkins,
    lessons,
    reviews,
    prayers,
    milestones,
    cards,
  };
}

/* ---------------------------------------------------------------------------------------------
 * Leagues
 * -------------------------------------------------------------------------------------------*/

export interface League {
  id: LeagueId;
  name: string;
  /** Power needed to reach this league. */
  min: number;
  armor: string;
}

/**
 * Pacing: three habits a day plus the prayer is about 35 power a day, so Silver takes about two
 * weeks, Gold five to six weeks, Platinum about three months and Diamond about six.
 */
export const LEAGUES: League[] = [
  { id: 'iron', name: 'Iron', min: 0, armor: 'Iron armor' },
  { id: 'silver', name: 'Silver', min: 500, armor: 'Silver armor' },
  { id: 'gold', name: 'Gold', min: 1500, armor: 'Gold armor' },
  { id: 'platinum', name: 'Platinum', min: 3500, armor: 'Platinum armor' },
  { id: 'diamond', name: 'Diamond', min: 7000, armor: 'Diamond armor' },
];

export interface LeagueStatus {
  league: League;
  next: League | null;
  /** 0–1 progress from this league to the next (1 at Diamond). */
  progress: number;
  /** Power still needed for the next league (0 at Diamond). */
  toNext: number;
  index: number;
}

export function leagueFor(power: number): LeagueStatus {
  const p = Math.max(0, power);
  let index = 0;
  for (let i = 0; i < LEAGUES.length; i++) if (p >= LEAGUES[i].min) index = i;
  const league = LEAGUES[index];
  const next = LEAGUES[index + 1] ?? null;
  if (!next) return { league, next: null, progress: 1, toNext: 0, index };
  const span = next.min - league.min;
  return { league, next, progress: (p - league.min) / span, toNext: next.min - p, index };
}

export function leagueIndex(id: LeagueId): number {
  return LEAGUES.findIndex((l) => l.id === id);
}

/** True when `current` is a higher league than the one the user last saw (league-up moment). */
export function leaguedUp(lastSeen: LeagueId | null, current: LeagueId): boolean {
  if (!lastSeen) return false;
  return leagueIndex(current) > leagueIndex(lastSeen);
}

/* ---------------------------------------------------------------------------------------------
 * Paths (classes)
 * -------------------------------------------------------------------------------------------*/

export interface Ability {
  name: string;
  /** What the ability means in real life: the panda only gains it because you did the work. */
  description: string;
}

export interface Path {
  id: PathId;
  name: string;
  tagline: string;
  /** How the panda talks on this path (used by the AI coach and the mood lines). */
  voice: string;
  /** Short sign-off the panda adds to its lines. */
  motto: string;
  abilities: Record<LeagueId, Ability>;
}

export const PATHS: Record<PathId, Path> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    tagline: 'Discipline. You show up, especially when it is hard.',
    voice: 'direct, brave and protective; short sentences; treats habits as training and slips as battles you get up from',
    motto: 'Shield up.',
    abilities: {
      iron: { name: 'Steady Stance', description: 'You keep showing up. The first armor is consistency.' },
      silver: { name: 'Iron Will', description: 'You hold your ground when old patterns call.' },
      gold: { name: 'Battle Cry', description: 'Your habits now pull you forward instead of you pushing them.' },
      platinum: { name: 'Unbreakable', description: 'One bad day no longer becomes a bad week.' },
      diamond: { name: "Legend's Blade", description: 'You are the person you set out to become.' },
    },
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    tagline: 'Insight. You learn the pattern, then you rewrite it.',
    voice: 'curious, wise and warm; uses small metaphors of spells, sparks and runes; turns lessons into knowledge',
    motto: 'The spell is one small step.',
    abilities: {
      iron: { name: 'First Spark', description: 'You started writing down what you learned.' },
      silver: { name: 'Frost Ward', description: 'You cool the urge before it turns into a mistake.' },
      gold: { name: 'Arcane Focus', description: 'Your lessons come back to you at the right moment.' },
      platinum: { name: 'Time Weave', description: 'You plan your week and your week follows.' },
      diamond: { name: 'Starfall', description: 'Your past is a library now, not a weight.' },
    },
  },
  monk: {
    id: 'monk',
    name: 'Monk',
    tagline: 'Calm. You breathe first, then you choose.',
    voice: 'calm, gentle and grounded; speaks slowly in simple words; focuses on breath, presence and self-compassion',
    motto: 'Breathe. One step.',
    abilities: {
      iron: { name: 'Still Breath', description: 'You pause before you react.' },
      silver: { name: 'Flowing Water', description: 'You bend with a hard day instead of breaking.' },
      gold: { name: 'Inner Light', description: 'Your mornings start with purpose, not with the past.' },
      platinum: { name: 'Lotus Mind', description: 'Calm is your default, not your goal.' },
      diamond: { name: 'Clear Sky', description: 'Peace that no longer depends on anyone else.' },
    },
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    tagline: 'Focus. You keep your eyes on the trail ahead.',
    voice: 'practical, focused and encouraging; talks about trails, aim and the next checkpoint; turns goals into plans',
    motto: 'Eyes on the trail.',
    abilities: {
      iron: { name: 'Keen Eye', description: 'You can see your goal clearly: date, time and place.' },
      silver: { name: 'Swift Step', description: 'You move toward it a little every day.' },
      gold: { name: 'True Aim', description: 'Your habits and your goals point the same way.' },
      platinum: { name: 'Pathfinder', description: 'You find a way even when the plan breaks.' },
      diamond: { name: 'Wild Heart', description: 'You are free, and you chose this path yourself.' },
    },
  },
};

export const PATH_IDS: PathId[] = ['warrior', 'mage', 'monk', 'ranger'];

/** Abilities the panda has at this league (all leagues up to and including it). */
export function unlockedAbilities(path: PathId, league: LeagueId): (Ability & { league: LeagueId })[] {
  const upTo = leagueIndex(league);
  return LEAGUES.slice(0, upTo + 1).map((l) => ({ ...PATHS[path].abilities[l.id], league: l.id }));
}

/* ---------------------------------------------------------------------------------------------
 * The panda's mood: it reacts to you, kindly
 * -------------------------------------------------------------------------------------------*/

export type PandaMood = 'radiant' | 'happy' | 'ready' | 'determined' | 'resting';

export interface MoodInput {
  logs: HabitLog[];
  checkins: Checkin[];
  today: DayKey;
}

export interface PandaState {
  mood: PandaMood;
  /** 0–1: share of planned habits done in the last 7 days (drives the aura). */
  energy: number;
  doneToday: number;
  plannedToday: number;
}

export function pandaState({ logs, checkins, today }: MoodInput): PandaState {
  const alive = live(logs);
  const todayLogs = alive.filter((l) => l.day === today);
  const plannedToday = todayLogs.length;
  const doneToday = todayLogs.filter((l) => l.status === 'done').length;
  const yesterday = addDays(today, -1);
  const missedYesterday = alive.some((l) => l.day === yesterday && l.status === 'planned');
  const recentSlip = live(checkins).some(
    (c) => c.outcome === 'repeated' && diffDays(c.on, today) >= 0 && diffDays(c.on, today) <= 1,
  );
  const week = alive.filter((l) => diffDays(l.day, today) >= 0 && diffDays(l.day, today) < 7 && l.status !== 'skipped');
  const energy = week.length ? week.filter((l) => l.status === 'done').length / week.length : 0.5;

  let mood: PandaMood = 'ready';
  if (plannedToday > 0 && doneToday === plannedToday) mood = 'radiant';
  else if (doneToday > 0) mood = 'happy';
  else if (recentSlip) mood = 'resting';
  else if (missedYesterday) mood = 'determined';
  return { mood, energy, doneToday, plannedToday };
}

const MOOD_LINES: Record<PandaMood, string[]> = {
  radiant: ['Everything done today. I can feel the armor getting stronger.', 'All of it, done. That is who we are now.'],
  happy: ['That one counted. Shall we do the next?', 'We started. Starting is the hardest part.'],
  ready: ['A new day. Pick the smallest step and we go.', 'I am ready when you are. Two minutes is enough.'],
  determined: ['Yesterday slipped. Never twice: one small step today.', 'We missed one. Today we take it back.'],
  resting: ['We fell. We get up. Nothing is lost.', 'A slip is a lesson, not a verdict. Let us start small.'],
};

/** What the panda says right now, in the voice of its path. Deterministic per day. */
export function pandaLine(mood: PandaMood, path: PathId | null, today: DayKey): string {
  const lines = MOOD_LINES[mood];
  const pick = lines[Math.abs(diffDays('2020-01-01', today)) % lines.length];
  return path ? `${pick} ${PATHS[path].motto}` : pick;
}
