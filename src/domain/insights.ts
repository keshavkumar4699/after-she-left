import { addDays, diffDays, formatDay } from './dates';
import { last7DaysProgress, summarize } from './progress';
import type { Checkin, Circumstance, DayKey, HabitLog, ID } from './types';

/** Completion for the last `weeks` rolling 7-day windows, oldest first. */
export function weeklyCompletion(logs: HabitLog[], today: DayKey, weeks = 4) {
  return Array.from({ length: weeks }, (_, i) => {
    const end = addDays(today, -7 * (weeks - 1 - i));
    const s = summarize(last7DaysProgress(logs, end));
    return { end, label: i === weeks - 1 ? 'This week' : formatDay(addDays(end, -6)), ...s };
  });
}

export function lessonStats(checkins: Checkin[], today: DayKey, days = 30) {
  const recent = checkins.filter((c) => !c.deletedAt && diffDays(c.on, today) >= 0 && diffDays(c.on, today) < days);
  const avoided = recent.filter((c) => c.outcome === 'avoided').length;
  const repeated = recent.filter((c) => c.outcome === 'repeated').length;
  const lastRepeat = checkins
    .filter((c) => !c.deletedAt && c.outcome === 'repeated')
    .map((c) => c.on)
    .sort()
    .pop();
  return {
    avoided,
    repeated,
    avoidRate: avoided + repeated === 0 ? 0 : avoided / (avoided + repeated),
    daysSinceRepeat: lastRepeat ? diffDays(lastRepeat, today) : null,
  };
}

export function topTriggers(checkins: Checkin[], circumstances: Circumstance[], limit = 3) {
  const counts = new Map<ID, number>();
  for (const c of checkins) {
    if (c.deletedAt || c.outcome !== 'repeated' || !c.circumstanceId) continue;
    counts.set(c.circumstanceId, (counts.get(c.circumstanceId) ?? 0) + 1);
  }
  const byId = new Map(circumstances.map((c) => [c.id, c]));
  return [...counts.entries()]
    .map(([id, count]) => ({ circumstance: byId.get(id), count }))
    .filter((x): x is { circumstance: Circumstance; count: number } => !!x.circumstance)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/* ---------------------------------------------------------------------------------------------
 * Plain-English meaning: a number is just data; what it means is the product.
 * -------------------------------------------------------------------------------------------*/

export interface WeekSummary {
  done: number;
  planned: number;
  ratio: number;
}

/** One coaching sentence for the last 7 days, compared with the 7 days before. */
export function weekCoachLine(current: WeekSummary, previous: WeekSummary, slips = 0): string {
  if (current.planned === 0) {
    return 'Nothing was planned in the last 7 days. Plan three tiny sessions and the week starts moving again.';
  }
  const pct = Math.round(current.ratio * 100);
  const delta = Math.round((current.ratio - previous.ratio) * 100);
  const slipNote = slips > 0 ? ` ${slips === 1 ? 'One slip' : `${slips} slips`} this month: each one is a lesson, not a verdict.` : '';
  if (current.ratio >= 0.85) {
    return `You kept ${current.done} of ${current.planned} promises (${pct}%). That is real consistency: consider levelling up one habit.${slipNote}`;
  }
  if (previous.planned > 0 && delta >= 10) {
    return `Up ${delta} points on the week before. Whatever you changed, keep doing it.${slipNote}`;
  }
  if (previous.planned > 0 && delta <= -10) {
    return `A harder week: ${current.done} of ${current.planned}. Shrink tomorrow's habits to their two-minute versions and rebuild.${slipNote}`;
  }
  if (current.ratio < 0.5) {
    return `${current.done} of ${current.planned} done. Too many plans at once? Fewer, smaller habits will stick better.${slipNote}`;
  }
  return `${pct}% this week, steady with the week before. Steady wins.${slipNote}`;
}

/** Where the panda's power comes from, in one sentence. */
export function powerInsight(b: { total: number; habits: number; checkins: number; lessons: number; reviews: number; prayers: number; milestones: number; cards?: number }): string {
  if (b.total === 0) return 'Every habit you keep, lesson you write and hard moment you check in on gives your panda power.';
  const parts: [string, number][] = [
    ['habits', b.habits],
    ['check-ins', b.checkins],
    ['lessons', b.lessons],
    ['reviews', b.reviews + (b.cards ?? 0)],
    ['morning prayers', b.prayers],
    ['goal milestones', b.milestones],
  ];
  const [name, value] = parts.sort((x, y) => y[1] - x[1])[0];
  const share = Math.round((value / b.total) * 100);
  const tip =
    name === 'habits'
      ? 'Checking in after a hard moment is worth 15, even if it went badly.'
      : 'Habits are the steadiest source: 10 power each, every day.';
  return `${share}% of your power comes from ${name}. ${tip}`;
}
