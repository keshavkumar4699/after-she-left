import { annualSavingsPercent, LIMITS, PRICES, shouldShowLaunchPaywall } from '../entitlements';

const base = { tier: 'trial' as const, onboarded: true, openDays: 7, today: '2026-10-10', lastShown: null };

describe('pricing', () => {
  it('yearly saves a third of 12 monthly payments', () => {
    expect(PRICES.monthly.usd).toBe(19.99);
    expect(PRICES.annual.usd).toBe(159.99);
    expect(annualSavingsPercent()).toBe(33);
    expect(annualSavingsPercent(10, 60)).toBe(50);
  });

  it('keeps every AI feature Premium-only with monthly fair-use limits', () => {
    expect(LIMITS.free).toMatchObject({ aiCoachPerMonth: 0, aiCardsPerMonth: 0, aiDictationPerMonth: 0, aiPrayersPerWeek: 0 });
    expect(LIMITS.premium).toMatchObject({ aiCoachPerMonth: 250, aiCardsPerMonth: 30, aiDictationPerMonth: 150 });
  });
});

describe('launch paywall', () => {
  it('opens first after 7 days of use, for trial and free users', () => {
    expect(shouldShowLaunchPaywall(base)).toBe(true);
    expect(shouldShowLaunchPaywall({ ...base, tier: 'free' })).toBe(true);
    expect(shouldShowLaunchPaywall({ ...base, openDays: 6 })).toBe(false);
  });

  it('never shows to Premium users or before onboarding', () => {
    expect(shouldShowLaunchPaywall({ ...base, tier: 'premium' })).toBe(false);
    expect(shouldShowLaunchPaywall({ ...base, onboarded: false })).toBe(false);
  });

  it('shows at most once every 3 days', () => {
    expect(shouldShowLaunchPaywall({ ...base, lastShown: '2026-10-10' })).toBe(false);
    expect(shouldShowLaunchPaywall({ ...base, lastShown: '2026-10-08' })).toBe(false);
    expect(shouldShowLaunchPaywall({ ...base, lastShown: '2026-10-07' })).toBe(true);
  });
});
