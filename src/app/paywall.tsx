import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { env } from '@/config/env';
import { formatDay, toDayKey } from '@/domain/dates';
import { LIMITS, PLAN_FEATURES, TRIAL_DAYS, type BillingPeriod } from '@/domain/entitlements';
import { LeagueEmblem } from '@/features/panda/LeagueBits';
import { Panda } from '@/features/panda/Panda';
import { getOffering, MANAGE_SUBSCRIPTION_URL, purchasePremium, restorePurchases, type Offering } from '@/services/billing';
import { useActiveHabits, useGoals, usePlanInfo, useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { METALS } from '@/theme/league';
import { useTheme } from '@/theme/ThemeProvider';
import { Accordion, Badge, Button, Card, Icon, PressableScale, Screen, Text, toast, type IconName } from '@/ui';

/**
 * Premium, character-first: the panda is what you are paying for. One clear offer (yearly
 * preselected, monthly beside it), benefits written as what changes for you, and a plain
 * comparison folded away for people who want the details.
 */
export default function PaywallScreen() {
  const { colors, radius, fonts } = useTheme();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const { tier, plan, trialDaysLeft } = usePlanInfo();
  const prog = useProgression();
  const openDays = useStore((s) => s.engagement.openDays);
  const markLaunchPaywallShown = useStore((s) => s.markLaunchPaywallShown);
  const habits = useActiveHabits();
  const goals = useGoals();
  const [offering, setOffering] = useState<Offering | null>(null);
  const [period, setPeriod] = useState<BillingPeriod>('annual');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [compare, setCompare] = useState(false);
  const name = prog.pandaName;
  const metal = METALS[prog.league.id];

  useEffect(() => {
    getOffering().then(setOffering);
  }, []);
  useEffect(() => {
    if (source === 'launch') markLaunchPaywallShown();
  }, [source, markLaunchPaywallShown]);

  const overLimit = habits.length > LIMITS.free.habits || goals.filter((g) => g.status === 'active').length > LIMITS.free.goals;
  const annual = offering?.annual ?? null;
  const chosen = period === 'annual' && annual ? annual : offering?.monthly;

  const perks: { icon: IconName; title: string; text: string }[] = [
    { icon: 'forum-outline', title: `Talk it through with ${name}`, text: `An AI coach in your ${prog.pathInfo?.name.toLowerCase() ?? 'own'} voice for urges, plans and bad nights.` },
    { icon: 'cards-outline', title: 'Turn your notes into cards', text: `Snap a page or upload a PDF. ${name} makes review cards that come back at the right time.` },
    { icon: 'microphone-outline', title: "Speak, don't type", text: `Say what happened. ${name} turns it into a lesson with an if–then plan.` },
    { icon: 'hands-pray', title: 'A prayer written for today', text: 'AI-written every morning, privately on your phone where supported.' },
    { icon: 'infinity', title: 'No limits, no ads', text: 'Unlimited habits, goals, lessons and place reminders.' },
  ];

  const buy = async () => {
    setBusy('buy');
    const res = await purchasePremium(period);
    setBusy(null);
    if (res.ok) {
      toast(`${name} has full power. Welcome to Premium.`, { icon: 'crown' });
      router.back();
    } else if (!res.cancelled) toast(res.error ?? 'The purchase did not go through. You have not been charged.', { icon: 'alert-circle-outline' });
  };

  const restore = async () => {
    setBusy('restore');
    const res = await restorePurchases();
    setBusy(null);
    toast(res.active ? 'Premium restored' : (res.error ?? 'No active subscription was found for this Google account.'), {
      icon: res.active ? 'crown' : 'information-outline',
    });
    if (res.active) router.back();
  };

  const notNow = () => (tier === 'free' && overLimit ? router.replace('/settings/downgrade') : router.back());

  const headline =
    tier === 'premium' ? `${name} has full power` : tier === 'trial' ? `Keep ${name}'s full power` : `Give ${name} its full power back`;
  const subline =
    tier === 'premium'
      ? 'Thank you. Every AI tool is working for you.'
      : tier === 'trial'
        ? `You have shown up on ${openDays} day${openDays === 1 ? '' : 's'}. ${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} of Premium left in your trial.`
        : 'Your trial has ended. Everything you built is still here.';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={[colors.heroGradient[0], colors.bg]} locations={[0, 0.5]} style={StyleSheet.absoluteFill} />
      <Screen
        back
        closeIcon
        headerCompact
        transparent
        footer={
          tier === 'premium' ? (
            <Button label="Manage subscription" icon="open-in-new" variant="outline" fullWidth onPress={() => WebBrowser.openBrowserAsync(MANAGE_SUBSCRIPTION_URL)} />
          ) : (
            <View style={{ gap: 8 }}>
              <Button
                label={chosen ? (period === 'annual' ? `Continue · ${chosen.priceString} a year` : `Continue · ${chosen.priceString} a month`) : 'Continue'}
                icon="crown"
                size="lg"
                fullWidth
                loading={busy === 'buy'}
                disabled={!offering}
                onPress={buy}
              />
              <Button label="Not now" variant="ghost" fullWidth onPress={notNow} />
            </View>
          )
        }>
        <View style={{ alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <View>
            <Panda league={prog.league.id} path={prog.path} mood="happy" energy={1} size={150} name={name} />
            <View style={[styles.emblem, { backgroundColor: colors.surface, borderColor: metal.base, borderRadius: radius.pill }]}>
              <LeagueEmblem league={prog.league.id} size={16} />
              <Text variant="caption">{prog.league.name}</Text>
            </View>
          </View>
          <Text variant="display" align="center">
            {headline}
          </Text>
          <Text variant="body" tone="muted" align="center" style={{ maxWidth: 340 }}>
            {subline}
          </Text>
        </View>

        <View style={{ gap: 12, marginBottom: 20 }}>
          {perks.map((p, i) => (
            <Animated.View key={p.title} entering={FadeInDown.delay(80 * i)} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[styles.perkIcon, { backgroundColor: colors.primarySoft, borderRadius: radius.md }]}>
                <Icon name={p.icon} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{p.title}</Text>
                <Text variant="caption" tone="muted">
                  {p.text}
                </Text>
              </View>
            </Animated.View>
          ))}
        </View>

        {tier !== 'premium' ? (
          <View style={{ gap: 12, marginBottom: 16 }} accessibilityRole="radiogroup">
            {annual ? (
              <PlanOption
                selected={period === 'annual'}
                onPress={() => setPeriod('annual')}
                title="Yearly"
                price={`${annual.perMonthString} / month`}
                detail={`${annual.priceString} billed once a year`}
                badge={offering && offering.savingsPercent > 0 ? `Save ${offering.savingsPercent}%` : 'Best value'}
              />
            ) : null}
            <PlanOption
              selected={period === 'monthly' || !annual}
              onPress={() => setPeriod('monthly')}
              title="Monthly"
              price={`${offering?.monthly.priceString ?? '…'} / month`}
              detail="Cancel anytime"
            />
            {tier === 'trial' ? (
              <Text variant="caption" tone="muted" align="center">
                No card was needed for your {TRIAL_DAYS}-day trial. You only pay if you choose a plan.
              </Text>
            ) : null}
          </View>
        ) : (
          <Card style={{ marginBottom: 16 }}>
            <Badge label={plan.premiumUntil ? `Renews ${formatDay(toDayKey(new Date(plan.premiumUntil)), { withYear: true })}` : 'Premium'} tone="primary" icon="crown" />
          </Card>
        )}

        <Card padding={8} style={{ marginBottom: 16 }}>
          <Accordion
            expanded={compare}
            onToggle={() => setCompare(!compare)}
            label="Compare Free and Premium"
            header={<Text variant="bodyStrong">Compare Free and Premium</Text>}>
            <View>
              <View style={[styles.row, { borderBottomColor: colors.border }]}>
                <Text variant="label" tone="muted" style={styles.feature}>
                  Feature
                </Text>
                <Text variant="label" tone="muted" style={styles.cell}>
                  Free
                </Text>
                <Text variant="label" tone="primary" style={styles.cell}>
                  Premium
                </Text>
              </View>
              {PLAN_FEATURES.map((f, i) => (
                <View key={f.label} style={[styles.row, i < PLAN_FEATURES.length - 1 && { borderBottomColor: colors.border }]}>
                  <Text variant="caption" style={styles.feature}>
                    {f.label}
                  </Text>
                  <Text variant="caption" tone="muted" style={styles.cell}>
                    {f.free}
                  </Text>
                  <Text variant="caption" style={[styles.cell, { fontFamily: fonts.semibold }]}>
                    {f.premium}
                  </Text>
                </View>
              ))}
            </View>
          </Accordion>
        </Card>

        {tier !== 'premium' ? (
          <Button label="Restore purchases" variant="outline" fullWidth loading={busy === 'restore'} onPress={restore} style={{ marginBottom: 16 }} />
        ) : null}

        <Text variant="caption" tone="subtle" align="center">
          Premium renews automatically each month or year until you cancel in Google Play at least 24 hours before renewal. AI features have
          fair-use limits shown above. App lock, export and cloud sync are always free.
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12 }}>
          <Text variant="caption" tone="primary" onPress={() => WebBrowser.openBrowserAsync(env.termsUrl)}>
            Terms
          </Text>
          <Text variant="caption" tone="primary" onPress={() => WebBrowser.openBrowserAsync(env.privacyUrl)}>
            Privacy
          </Text>
        </View>
        {offering?.provider === 'test' && __DEV__ ? (
          <Text variant="caption" tone="subtle" align="center" style={{ marginTop: 12 }}>
            Development build: purchases use a test provider until a RevenueCat key is configured.
          </Text>
        ) : null}
      </Screen>
    </View>
  );
}

function PlanOption({
  selected,
  onPress,
  title,
  price,
  detail,
  badge,
}: {
  selected: boolean;
  onPress: () => void;
  title: string;
  price: string;
  detail: string;
  badge?: string;
}) {
  const { colors, radius } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${title}, ${price}, ${detail}${badge ? `, ${badge}` : ''}`}
      style={[
        styles.plan,
        {
          borderRadius: radius.lg,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
        },
      ]}>
      <Icon name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={24} color={selected ? colors.primary : colors.textSubtle} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="bodyStrong">{title}</Text>
          {badge ? <Badge label={badge} tone="accent" /> : null}
        </View>
        <Text variant="caption" tone="muted">
          {detail}
        </Text>
      </View>
      <Text variant="bodyStrong">{price}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  perkIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  emblem: { position: 'absolute', bottom: 4, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1.5 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'transparent' },
  feature: { flex: 1.4 },
  cell: { flex: 1, textAlign: 'center' },
});
