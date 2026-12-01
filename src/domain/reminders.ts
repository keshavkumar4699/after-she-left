import { addDays, dayKeyToDate, diffDays, isWithinWindow, lastNDays, minutesOf, toDayKey, weekdayOf } from './dates';
import { missedYesterday } from './progress';
import type { Quote } from './quotes';
import { hashString, mulberry32, shuffle } from './random';
import type { Circumstance, DayKey, Habit, HabitLog, Mistake, TimeOfDay } from './types';

/**
 * Reminder planner. Produces the full list of local notifications the device *should* have for
 * the next 7 days. The notification service reconciles the OS schedule to this list
 * (cancel + reschedule), so planning is idempotent and safe to run on every change.
 */

export type ReminderChannel = 'reminders' | 'prayer' | 'nudges' | 'review';

export type ReminderTrigger =
  | { type: 'daily'; hour: number; minute: number }
  /** weekday uses the OS convention: 1 = Sunday … 7 = Saturday. */
  | { type: 'weekly'; weekday: number; hour: number; minute: number }
  | { type: 'date'; at: number };

export interface DesiredNotification {
  id: string;
  channel: ReminderChannel;
  title: string;
  body: string;
  trigger: ReminderTrigger;
  category?: 'habit' | 'lesson';
  data: { route: string; kind: string; refId?: string };
}

export interface ReminderSettings {
  prayerTime: TimeOfDay;
  reviewTime: TimeOfDay;
  quietHours: { start: TimeOfDay; end: TimeOfDay };
  activeHours: { start: TimeOfDay; end: TimeOfDay };
  privacy: boolean;
  enabled: {
    circumstances: boolean;
    prayer: boolean;
    nudges: boolean;
    review: boolean;
    planning: boolean;
    neverMissTwice: boolean;
  };
}

export interface ReminderInput {
  settings: ReminderSettings;
  circumstances: Circumstance[];
  mistakes: Mistake[];
  habits: Habit[];
  logs: HabitLog[];
  quotes: Quote[];
  /** Per-install seed so quote cycles differ between users but stay stable on one device. */
  seed: number;
  scheduledCircumstanceLimit: number;
  /** The panda's name: reminders come from the panda, in a human voice. */
  pandaName?: string;
  /** Last day the app was opened. Reminders back off when the user stays away (see below). */
  lastOpenDay?: DayKey | null;
  now: Date;
  horizonDays?: number;
}

const NUDGES_PER_WEEK = 4;

/**
 * Backoff when the user stays away, so reminders never turn into noise:
 *  - away 0–2 days: everything, as planned;
 *  - away 3–6 days: only a gentle "come back" note every other morning (lessons still remind);
 *  - away 7 days: one honest goodbye ("I'll stop for now"), then silence until the app is opened.
 * Lesson reminders at risky moments (circumstances) are never backed off: the user set them.
 */
export const BACKOFF = { comebackAfter: 3, goodbyeAfter: 7 } as const;

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
const NEVER_MISS_TWICE_AT: TimeOfDay = { hour: 19, minute: 30 };
/** Weekly planning: Sunday at 7 PM. */
const PLANNING_AT: TimeOfDay = { hour: 19, minute: 0 };

/** Day number since epoch, used to walk the quote cycle one step per day. */
function dayNumber(day: DayKey): number {
  return diffDays('1970-01-01', day);
}

/**
 * A quote per day from a seeded permutation of the library, walked one step per day: any given
 * quote comes back only after the whole library has been used (≈ 4 months with 120 quotes).
 */
export function quoteForDay(quotes: Quote[], seed: number, day: DayKey): Quote | null {
  if (quotes.length === 0) return null;
  const order = shuffle(quotes, mulberry32(seed ^ hashString('quote-cycle')));
  return order[((dayNumber(day) % quotes.length) + quotes.length) % quotes.length];
}

function inQuiet(t: TimeOfDay, s: ReminderSettings) {
  return isWithinWindow(t, s.quietHours.start, s.quietHours.end);
}

/** A deterministic time inside the active hours (5-minute steps), avoiding quiet hours. */
function nudgeTime(day: DayKey, seed: number, s: ReminderSettings): TimeOfDay | null {
  const start = minutesOf(s.activeHours.start);
  let end = minutesOf(s.activeHours.end);
  if (end <= start) end += 24 * 60;
  const rand = mulberry32(seed ^ hashString(`nudge-time:${day}`));
  for (let attempt = 0; attempt < 6; attempt++) {
    const m = (start + Math.floor((rand() * (end - start)) / 5) * 5) % (24 * 60);
    const t = { hour: Math.floor(m / 60), minute: m % 60 };
    if (!inQuiet(t, s)) return t;
  }
  return null;
}

export function planNotifications(input: ReminderInput): DesiredNotification[] {
  const { settings: s, now, seed } = input;
  const horizon = input.horizonDays ?? 7;
  const today = toDayKey(now);
  const days = lastNDays(addDays(today, horizon - 1), horizon); // today … today+horizon-1
  const out: DesiredNotification[] = [];
  const at = (day: DayKey, t: TimeOfDay) => dayKeyToDate(day, t).getTime();

  const panda = input.pandaName?.trim() || 'Bao';
  /** Days since the app was last opened, as of `day`. */
  const away = (day: DayKey) => (input.lastOpenDay ? Math.max(0, diffDays(input.lastOpenDay, day)) : 0);
  const engaged = (day: DayKey) => away(day) < BACKOFF.comebackAfter;
  const activeIds = new Set(input.habits.filter((h) => !h.deletedAt && h.status === 'active').map((h) => h.id));
  const habitName = new Map(input.habits.map((h) => [h.id, h.name]));
  const plannedOn = (day: DayKey) =>
    input.logs
      .filter((l) => !l.deletedAt && l.day === day && l.status === 'planned' && activeIds.has(l.habitId))
      .map((l) => habitName.get(l.habitId)!)
      .filter(Boolean);

  // 1. Morning prayer: written for that day, from the panda. Privacy mode never names habits.
  for (const day of days) {
    const when = at(day, s.prayerTime);
    if (when <= now.getTime()) continue;
    const a = away(day);
    if (a < BACKOFF.comebackAfter) {
      if (!s.enabled.prayer) continue;
      const names = plannedOn(day).slice(0, 2);
      out.push({
        id: `prayer:${day}`,
        channel: 'prayer',
        title: s.privacy ? 'Good morning' : `${panda}: good morning`,
        body:
          s.privacy || names.length === 0
            ? 'Your prayer is ready. One minute to set the day, then we go.'
            : `${joinNames(names)} ${names.length > 1 ? 'are' : 'is'} planned today. Your prayer is ready: one minute, then we go.`,
        trigger: { type: 'date', at: when },
        data: { route: '/prayer', kind: 'prayer' },
      });
    } else if (a < BACKOFF.goodbyeAfter) {
      // Every other morning, a gentle note instead of the usual reminders.
      if ((a - BACKOFF.comebackAfter) % 2 !== 0 || !(s.enabled.prayer || s.enabled.nudges)) continue;
      out.push({
        id: `comeback:${day}`,
        channel: 'prayer',
        title: s.privacy ? 'A gentle hello' : `${panda} misses you`,
        body: 'No pressure and no guilt. Two minutes today is enough to begin again.',
        trigger: { type: 'date', at: when },
        data: { route: '/', kind: 'comeback' },
      });
    } else if (a === BACKOFF.goodbyeAfter && (s.enabled.prayer || s.enabled.nudges)) {
      out.push({
        id: `goodbye:${day}`,
        channel: 'prayer',
        title: s.privacy ? 'A note for you' : `A note from ${panda}`,
        body: "These reminders don't seem to be helping, so I'll stop sending them for now. I'll be here whenever you're ready.",
        trigger: { type: 'date', at: when },
        data: { route: '/', kind: 'goodbye' },
      });
    }
  }

  // 2. Scheduled circumstances (free tier: only the first N).
  if (s.enabled.circumstances) {
    const scheduled = input.circumstances
      .filter((c) => !c.deletedAt && !c.paused && c.schedule)
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, input.scheduledCircumstanceLimit);
    for (const c of scheduled) {
      const lesson = input.mistakes
        .filter((m) => !m.deletedAt && !m.paused && m.status !== 'archived' && m.circumstanceIds.includes(c.id))
        .sort((a, b) => b.severity - a.severity)[0];
      const title = s.privacy ? 'A gentle reminder' : c.name;
      const body = s.privacy
        ? 'Tap to see your lesson for this moment.'
        : lesson
          ? `If ${lesson.solution.ifThen.if}, then ${lesson.solution.ifThen.then}.`
          : 'Pause. Remember what you learned.';
      const weekdays = c.schedule!.weekdays.length ? c.schedule!.weekdays : [0, 1, 2, 3, 4, 5, 6];
      for (const wd of weekdays) {
        out.push({
          id: `circ:${c.id}:${wd}`,
          channel: 'reminders',
          title,
          body,
          category: 'lesson',
          trigger: { type: 'weekly', weekday: wd + 1, hour: c.schedule!.time.hour, minute: c.schedule!.time.minute },
          data: { route: `/checkin?circumstance=${c.id}`, kind: 'circumstance', refId: c.id },
        });
      }
    }
  }

  // 3. Spaced-review digest: one notification on days with lessons due.
  if (s.enabled.review) {
    const reviewable = input.mistakes.filter((m) => !m.deletedAt && !m.paused && m.status !== 'archived');
    for (const day of days) {
      const due = reviewable.filter((m) => diffDays(m.review.nextReviewOn, day) >= 0).length;
      const when = at(day, s.reviewTime);
      if (due === 0 || when <= now.getTime() || !engaged(day)) continue;
      out.push({
        id: `review:${day}`,
        channel: 'review',
        title: s.privacy ? 'Time to reflect' : `${due} lesson${due > 1 ? 's' : ''} to review`,
        body: `Two minutes with ${panda} keeps the lesson alive, and each one you remember adds power.`,
        trigger: { type: 'date', at: when },
        data: { route: '/review', kind: 'review' },
      });
    }
  }

  // 4. Weekly planning, Sunday evening (only while the user is around).
  if (s.enabled.planning) {
    for (const day of days) {
      if (weekdayOf(day) !== 0) continue;
      const when = at(day, PLANNING_AT);
      if (when <= now.getTime() || away(day) >= BACKOFF.goodbyeAfter - 1) continue;
      out.push({
        id: `planning:${day}`,
        channel: 'reminders',
        title: 'Plan your week',
        body: 'Ten minutes now makes the whole week easier. Timing is flexible; showing up is not.',
        trigger: { type: 'date', at: when },
        data: { route: '/planner', kind: 'planning' },
      });
    }
  }

  // 5. Quote nudges: about 4 per week, only on days with habits planned.
  const activeHabits = new Map(input.habits.filter((h) => !h.deletedAt && h.status === 'active').map((h) => [h.id, h]));
  if (s.enabled.nudges && input.quotes.length > 0) {
    for (const day of days) {
      const planned = input.logs.filter(
        (l) => !l.deletedAt && l.day === day && l.status === 'planned' && activeHabits.has(l.habitId),
      );
      if (planned.length === 0 || !engaged(day)) continue;
      const roll = mulberry32(seed ^ hashString(`nudge-day:${day}`))();
      if (roll >= NUDGES_PER_WEEK / 7) continue;
      const time = nudgeTime(day, seed, s);
      if (!time || at(day, time) <= now.getTime()) continue;
      const quote = quoteForDay(input.quotes, seed, day)!;
      const habit = activeHabits.get(planned[0].habitId)!;
      out.push({
        id: `nudge:${day}`,
        channel: 'nudges',
        title: s.privacy ? 'A small step today' : `${habit.emoji} ${habit.name}: ${habit.twoMinute || 'show up today'}`,
        body: `“${quote.text}”${quote.author ? ` · ${quote.author}` : ''}`,
        category: 'habit',
        trigger: { type: 'date', at: at(day, time) },
        data: { route: '/(tabs)/habits', kind: 'nudge', refId: habit.id },
      });
    }
  }

  // 6. Never miss twice: tonight, if a habit was missed yesterday and is still not done today.
  if (s.enabled.neverMissTwice) {
    const missed = missedYesterday([...activeHabits.values()], input.logs, today);
    const doneToday = new Set(input.logs.filter((l) => l.day === today && l.status === 'done').map((l) => l.habitId));
    const stillOpen = missed.filter((h) => !doneToday.has(h.id));
    const when = at(today, NEVER_MISS_TWICE_AT);
    if (stillOpen.length > 0 && when > now.getTime() && !inQuiet(NEVER_MISS_TWICE_AT, s) && engaged(today)) {
      out.push({
        id: `nmt:${today}`,
        channel: 'nudges',
        title: 'Never miss twice',
        body: s.privacy
          ? 'One small step today keeps the chain alive.'
          : `${stillOpen[0].name} slipped yesterday. Two minutes today keeps the chain alive, and ${panda} gets the power.`,
        category: 'habit',
        trigger: { type: 'date', at: when },
        data: { route: '/', kind: 'never-miss-twice', refId: stillOpen[0].id },
      });
    }
  }

  return out;
}

export const weekdayToOs = (weekday: number) => weekday + 1;
export const todayWeekday = (now: Date) => weekdayOf(toDayKey(now));
