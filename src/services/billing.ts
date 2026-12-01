import { Platform } from 'react-native';

import { env } from '@/config/env';
import { annualSavingsPercent, DAY_MS, PRICES, type BillingPeriod } from '@/domain/entitlements';
import { useStore } from '@/store/useStore';

/**
 * Subscription billing: Premium monthly or yearly through Google Play Billing, via RevenueCat.
 * RevenueCat needs a native build and an API key; without them a clearly-labelled test
 * provider is used in development so the full upgrade flow can still be exercised.
 */

export interface PlanOffer {
  period: BillingPeriod;
  priceString: string;
  /** The yearly price expressed per month, for comparison. */
  perMonthString: string;
}

export interface Offering {
  monthly: PlanOffer;
  annual: PlanOffer | null;
  /** How much the yearly plan saves versus 12 monthly payments, in percent. */
  savingsPercent: number;
  provider: 'revenuecat' | 'test';
}

export interface PurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
}

type PurchasesModule = typeof import('react-native-purchases').default;
type RcPackage = import('react-native-purchases').PurchasesPackage;

// RevenueCat runs in "Preview API mode" inside Expo Go, so it is safe to load whenever a key exists.
const canUseRevenueCat = Platform.OS === 'android' && !!env.revenueCatAndroidKey;

let purchases: PurchasesModule | null = null;
let configuredFor: string | null | undefined;

function rc(): PurchasesModule | null {
  if (!canUseRevenueCat) return null;
  if (!purchases) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    purchases = (require('react-native-purchases') as { default: PurchasesModule }).default;
  }
  return purchases;
}

export function billingProvider(): Offering['provider'] {
  return canUseRevenueCat ? 'revenuecat' : 'test';
}

/** Links purchases to the signed-in account; signing out returns to an anonymous RevenueCat user. */
export async function initBilling(uid: string | null): Promise<void> {
  const p = rc();
  if (!p || configuredFor === uid) return;
  try {
    if (configuredFor === undefined) {
      p.configure({ apiKey: env.revenueCatAndroidKey, appUserID: uid ?? undefined });
    } else if (uid) {
      await p.logIn(uid);
    } else {
      // Without this, the next account on this phone would inherit the previous subscription.
      await p.logOut().catch(() => {});
    }
    configuredFor = uid;
    await refreshEntitlement();
  } catch (e) {
    console.warn('[billing] init failed', e);
  }
}

async function applyCustomerInfo(info: { entitlements: { active: Record<string, { expirationDate: string | null }> } }) {
  const ent = info.entitlements.active[env.revenueCatEntitlement];
  const store = useStore.getState();
  if (ent) {
    const until = ent.expirationDate ? Date.parse(ent.expirationDate) : Date.now() + 31 * DAY_MS;
    store.setPlan({ tier: 'premium', premiumUntil: until });
    store.resumePaused();
  } else if (store.plan.tier === 'premium' && store.plan.source === 'local') {
    store.setPlan({ tier: 'free', premiumUntil: null });
  }
}

export async function refreshEntitlement(): Promise<void> {
  const p = rc();
  if (!p) return;
  const info = await p.getCustomerInfo();
  await applyCustomerInfo(info);
}

const fallbackOffering = (): Offering => ({
  monthly: { period: 'monthly', priceString: PRICES.monthly.label, perMonthString: PRICES.monthly.perMonthLabel },
  annual: { period: 'annual', priceString: PRICES.annual.label, perMonthString: PRICES.annual.perMonthLabel },
  savingsPercent: annualSavingsPercent(),
  provider: 'test',
});

async function packages(): Promise<{ monthly: RcPackage | null; annual: RcPackage | null }> {
  const p = rc();
  if (!p) return { monthly: null, annual: null };
  const current = (await p.getOfferings()).current;
  return {
    monthly: current?.monthly ?? current?.availablePackages.find((x) => x.packageType === 'MONTHLY') ?? null,
    annual: current?.annual ?? current?.availablePackages.find((x) => x.packageType === 'ANNUAL') ?? null,
  };
}

export async function getOffering(): Promise<Offering> {
  if (!rc()) return fallbackOffering();
  try {
    const { monthly, annual } = await packages();
    if (!monthly) return fallbackOffering();
    const m = monthly.product;
    const a = annual?.product;
    return {
      monthly: { period: 'monthly', priceString: m.priceString, perMonthString: m.priceString },
      annual: a ? { period: 'annual', priceString: a.priceString, perMonthString: a.pricePerMonthString ?? a.priceString } : null,
      savingsPercent: a ? annualSavingsPercent(m.price, a.price) : 0,
      provider: 'revenuecat',
    };
  } catch (e) {
    console.warn('[billing] offerings failed', e);
    return fallbackOffering();
  }
}

export async function purchasePremium(period: BillingPeriod = 'annual'): Promise<PurchaseResult> {
  const p = rc();
  if (p) {
    try {
      const pkgs = await packages();
      const pkg = pkgs[period] ?? pkgs.monthly;
      if (!pkg) return { ok: false, error: 'The subscription is not available right now. Please try again later.' };
      const { customerInfo } = await p.purchasePackage(pkg);
      await applyCustomerInfo(customerInfo);
      return { ok: !!customerInfo.entitlements.active[env.revenueCatEntitlement] };
    } catch (e) {
      const err = e as { userCancelled?: boolean; message?: string };
      if (err.userCancelled) return { ok: false, cancelled: true };
      return { ok: false, error: err.message ?? 'The purchase did not go through. You have not been charged.' };
    }
  }
  if (__DEV__) {
    // Test provider: simulates a successful subscription for this device only.
    const store = useStore.getState();
    store.setPlan({ tier: 'premium', premiumUntil: Date.now() + (period === 'annual' ? 365 : 30) * DAY_MS });
    store.resumePaused();
    return { ok: true };
  }
  return { ok: false, error: 'Purchases are not available in this build.' };
}

export async function restorePurchases(): Promise<{ ok: boolean; active: boolean; error?: string }> {
  const p = rc();
  if (!p) {
    const plan = useStore.getState().plan;
    return { ok: true, active: !!plan.premiumUntil && plan.premiumUntil > Date.now() };
  }
  try {
    const info = await p.restorePurchases();
    await applyCustomerInfo(info);
    return { ok: true, active: !!info.entitlements.active[env.revenueCatEntitlement] };
  } catch (e) {
    return { ok: false, active: false, error: (e as Error).message };
  }
}

export const MANAGE_SUBSCRIPTION_URL = 'https://play.google.com/store/account/subscriptions?package=com.aftersheleft.app';
