import { diffDays } from './dates';
import type { DayKey, ID, PlanState, PlanTier, Timestamp } from './types';

/**
 * Pricing model: 14-day free trial of everything → Premium at $19.99/month or $159.99/year
 * (save 33%), AI included with monthly fair-use limits. Without Premium the app shows ads and
 * applies the free-tier limits below. App lock and data export are never paywalled.
 *
 * Fallback prices only: the store's localised price (RevenueCat) is shown whenever available.
 */

export const TRIAL_DAYS = 14;
export const DAY_MS = 86_400_000;

export type BillingPeriod = 'monthly' | 'annual';

export const PRICES: Record<BillingPeriod, { usd: number; label: string; perMonthLabel: string }> = {
  monthly: { usd: 19.99, label: '$19.99', perMonthLabel: '$19.99' },
  annual: { usd: 159.99, label: '$159.99', perMonthLabel: '$13.33' },
};

/** Percentage saved by paying yearly instead of monthly (rounded down). */
export function annualSavingsPercent(monthly = PRICES.monthly.usd, annual = PRICES.annual.usd): number {
  return Math.floor((1 - annual / (monthly * 12)) * 100);
}

export interface Limits {
  habits: number;
  goals: number;
  mistakes: number;
  locationCircumstances: number;
  scheduledCircumstances: number;
  aiPrayersPerWeek: number;
  regenerationsPerDay: number;
  /** Premium AI, monthly fair-use limits (sized so even the heaviest user leaves ≥ 50% margin). */
  aiCoachPerMonth: number;
  aiCardsPerMonth: number;
  aiDictationPerMonth: number;
  monthHistoryMonths: number;
  fullInsights: boolean;
  ads: boolean;
}

const UNLIMITED = Number.POSITIVE_INFINITY;

export const LIMITS: Record<'free' | 'premium', Limits> = {
  free: {
    habits: 5,
    goals: 10,
    mistakes: 25,
    locationCircumstances: 1,
    scheduledCircumstances: 3,
    // Free prayers are composed on the phone; cloud AI is a Premium feature.
    aiPrayersPerWeek: 0,
    regenerationsPerDay: 0,
    aiCoachPerMonth: 0,
    aiCardsPerMonth: 0,
    aiDictationPerMonth: 0,
    monthHistoryMonths: 3,
    fullInsights: false,
    ads: true,
  },
  premium: {
    habits: UNLIMITED,
    goals: UNLIMITED,
    mistakes: UNLIMITED,
    locationCircumstances: 95, // Android allows 100 geofences per app; keep headroom.
    scheduledCircumstances: UNLIMITED,
    aiPrayersPerWeek: 7,
    regenerationsPerDay: 2,
    aiCoachPerMonth: 250,
    aiCardsPerMonth: 30,
    aiDictationPerMonth: 150,
    monthHistoryMonths: UNLIMITED,
    fullInsights: true,
    ads: false,
  },
};

export type LimitKey = 'habits' | 'goals' | 'mistakes' | 'locationCircumstances' | 'scheduledCircumstances';

export const LIMIT_LABELS: Record<LimitKey, string> = {
  habits: 'active habits',
  goals: 'active goals',
  mistakes: 'lessons',
  locationCircumstances: 'location reminders',
  scheduledCircumstances: 'scheduled reminders',
};

export function newTrialPlan(now: Timestamp): PlanState {
  return { tier: 'trial', trialStartedAt: now, trialEndsAt: now + TRIAL_DAYS * DAY_MS, premiumUntil: null, source: 'local' };
}

/** The tier that applies right now, after trial expiry and subscription end are considered. */
export function effectiveTier(plan: PlanState, now: Timestamp): PlanTier {
  if (plan.premiumUntil && plan.premiumUntil > now) return 'premium';
  if (plan.tier === 'premium' && !plan.premiumUntil) return 'premium';
  if (now < plan.trialEndsAt) return 'trial';
  return 'free';
}

export function limitsFor(tier: PlanTier): Limits {
  return tier === 'free' ? LIMITS.free : LIMITS.premium;
}

export function trialDaysLeft(plan: PlanState, now: Timestamp): number {
  return Math.max(0, Math.ceil((plan.trialEndsAt - now) / DAY_MS));
}

export interface LimitCheck {
  ok: boolean;
  used: number;
  limit: number;
  key: LimitKey;
}

export function checkLimit(key: LimitKey, used: number, tier: PlanTier): LimitCheck {
  const limit = limitsFor(tier)[key];
  return { ok: used < limit, used, limit, key };
}

export function formatLimit(limit: number): string {
  return Number.isFinite(limit) ? String(limit) : 'Unlimited';
}

/**
 * Downgrade to free: nothing is deleted. Keep `limit` items active (the user's picks first, then
 * the most recently updated) and pause the rest until the user upgrades again.
 */
export function downgradeSelection<T extends { id: ID; updatedAt: Timestamp }>(
  items: T[],
  limit: number,
  keepIds: ID[] = [],
): { active: ID[]; paused: ID[] } {
  if (items.length <= limit) return { active: items.map((i) => i.id), paused: [] };
  const keep = new Set(keepIds);
  const ranked = [...items].sort(
    (a, b) => Number(keep.has(b.id)) - Number(keep.has(a.id)) || b.updatedAt - a.updatedAt,
  );
  return { active: ranked.slice(0, limit).map((i) => i.id), paused: ranked.slice(limit).map((i) => i.id) };
}

/** Comparison rows for the pricing page. */
export const PLAN_FEATURES: { label: string; free: string; premium: string }[] = [
  { label: 'Active habits', free: '5', premium: 'Unlimited' },
  { label: 'Active goals', free: '10', premium: 'Unlimited' },
  { label: 'Lessons (mistakes)', free: '25', premium: 'Unlimited' },
  { label: 'Location reminders', free: '1', premium: 'Up to 95' },
  { label: 'Scheduled reminders', free: '3', premium: 'Unlimited' },
  { label: 'Daily prayer', free: 'Composed on your phone', premium: 'AI-written daily + 2 rewrites' },
  { label: 'AI coach (your panda)', free: '–', premium: '250 messages / month' },
  { label: 'Cards from your notes', free: '–', premium: '30 uploads / month' },
  { label: 'Voice dictation to lessons', free: '–', premium: '150 / month' },
  { label: 'Habit history', free: '3 months', premium: 'Full' },
  { label: 'Insights', free: 'Basic', premium: 'Full' },
  { label: 'Ads', free: 'Yes', premium: 'None' },
  { label: 'App lock, export, cloud sync', free: 'Included', premium: 'Included' },
];

/* ---------------------------------------------------------------------------------------------
 * The paywall at launch: after a week of real use, not before, and never nagging.
 * -------------------------------------------------------------------------------------------*/

/** The paywall opens first at launch once the app was used on this many distinct days. */
export const LAUNCH_PAYWALL_AFTER_DAYS = 7;
/** …and then at most once every this many days until the user subscribes. */
export const LAUNCH_PAYWALL_EVERY_DAYS = 3;

export function shouldShowLaunchPaywall(input: {
  tier: PlanTier;
  onboarded: boolean;
  openDays: number;
  today: DayKey;
  lastShown: DayKey | null;
}): boolean {
  if (input.tier === 'premium' || !input.onboarded) return false;
  if (input.openDays < LAUNCH_PAYWALL_AFTER_DAYS) return false;
  if (input.lastShown && diffDays(input.lastShown, input.today) < LAUNCH_PAYWALL_EVERY_DAYS) return false;
  return true;
}
