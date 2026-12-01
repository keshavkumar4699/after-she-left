import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';

import { BEGINNER_MAX_HABITS } from '@/domain/coaching';
import { toDayKey, weekDays } from '@/domain/dates';
import { PRICES, TRIAL_DAYS } from '@/domain/entitlements';
import { PATH_IDS, PATHS, type PathId } from '@/domain/progression';
import { HABIT_TEMPLATES } from '@/features/habits/templates';
import { Panda } from '@/features/panda/Panda';
import { STYLE_OPTIONS } from '@/features/prayer/styles';
import { authenticate, lockAvailability } from '@/services/lock';
import { requestNotificationPermission } from '@/services/notifications';
import { buildDemo } from '@/store/demo';
import { useStore } from '@/store/useStore';
import { PATH_LOOKS } from '@/theme/league';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Button, Card, Icon, ListItem, PressableScale, RadioGroup, Screen, Stepper, Switch, Text, TextField, toast } from '@/ui';

const STEPS = ['You', 'Path', 'Prayer', 'Habits', 'Reminders'];

export default function Onboarding() {
  const { colors, radius } = useTheme();
  const completeOnboarding = useStore((s) => s.completeOnboarding);
  const loadDemo = useStore((s) => s.loadDemo);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [pandaName, setPandaName] = useState('Bao');
  const [path, setPath] = useState<PathId>('warrior');
  const [style, setStyle] = useState<'secular' | 'spiritual' | 'faith'>('secular');
  const [addressee, setAddressee] = useState('');
  const [picked, setPicked] = useState<string[]>(['Gym']);
  const [notify, setNotify] = useState(false);
  const [lock, setLock] = useState(false);
  const panda = pandaName.trim() || 'Bao';

  const finish = () => {
    completeOnboarding({
      displayName: name.trim(),
      pandaName: panda,
      path,
      prayerStyle: style,
      prayerAddressee: addressee.trim(),
      appLock: lock,
    });
    const s = useStore.getState();
    picked.forEach((n, i) => {
      const t = HABIT_TEMPLATES.find((x) => x.name === n);
      if (!t) return;
      s.addHabit({
        ...t,
        level: 1,
        preferredDays: [],
        intention: { behavior: '', when: '', where: '' },
        bundle: '',
        status: 'active',
        goalId: null,
        order: i,
      });
    });
    const today = toDayKey();
    useStore.getState().autoPlanWeek(weekDays(today, useStore.getState().settings.weekStartsOn));
    router.replace('/');
  };

  const explore = () => {
    loadDemo(buildDemo(name.trim() || 'Alex'));
    toast('Sample data loaded. Explore freely; reset any time in Me.', { icon: 'database-check-outline' });
    router.replace('/');
  };

  if (step === 0) {
    return (
      <Screen>
        <Animated.View entering={FadeIn.duration(500)} style={{ alignItems: 'center', gap: 12, paddingTop: 16 }}>
          <Panda league="iron" path={null} mood="ready" size={200} name="Bao" />
          <Text variant="display" align="center">
            Meet Bao
          </Text>
          <Text variant="body" tone="muted" align="center" style={{ maxWidth: 320 }}>
            Bao grows stronger every time you keep a promise to yourself. Today Bao wears iron. Where you take it is up to you.
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(300)} style={{ gap: 12, marginTop: 32 }}>
          <Button label="Get started" size="lg" iconRight="arrow-right" fullWidth onPress={() => setStep(1)} />
          <Button label="Explore with sample data" variant="ghost" fullWidth onPress={explore} />
        </Animated.View>
      </Screen>
    );
  }

  const footer = (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Button label="Back" variant="outline" onPress={() => setStep(step - 1)} style={{ flex: 1 }} fullWidth />
      {step < STEPS.length ? (
        <Button
          label="Continue"
          iconRight="arrow-right"
          onPress={() => setStep(step + 1)}
          style={{ flex: 2 }}
          fullWidth
          disabled={step === 4 && picked.length === 0}
        />
      ) : (
        <Button label={`Begin with ${panda}`} icon="check" onPress={finish} style={{ flex: 2 }} fullWidth />
      )}
    </View>
  );

  return (
    <Screen footer={footer}>
      <View style={{ marginBottom: 24 }}>
        <Stepper steps={STEPS} current={step - 1} />
      </View>
      <Animated.View key={step} entering={FadeInRight.duration(250)} style={{ gap: 20 }}>
        {step === 1 ? (
          <>
            <Text variant="title">What should {panda} call you?</Text>
            <TextField placeholder="Your first name" value={name} onChangeText={setName} autoFocus icon="account-outline" />
            <Text variant="title" style={{ marginTop: 8 }}>
              Name your panda
            </Text>
            <TextField placeholder="Bao" value={pandaName} onChangeText={setPandaName} icon="panda" maxLength={20} />
            <Text variant="caption" tone="muted">
              {panda} will remind you, cheer you on and write your morning prayer with you.
            </Text>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text variant="title">Choose {panda}&apos;s path</Text>
            <Text variant="body" tone="muted">
              The path decides {panda}&apos;s powers and how {panda} talks to you. You can change it later.
            </Text>
            <View style={{ alignItems: 'center' }}>
              <Panda league="iron" path={path} mood="happy" size={150} name={panda} />
            </View>
            <View style={{ gap: 12 }}>
              {PATH_IDS.map((id) => {
                const p = PATHS[id];
                const on = path === id;
                return (
                  <PressableScale
                    key={id}
                    onPress={() => setPath(id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${p.name}: ${p.tagline}`}
                    style={[
                      styles.option,
                      { borderRadius: radius.lg, borderColor: on ? PATH_LOOKS[id].aura : colors.border, backgroundColor: on ? colors.surfaceRaised : colors.surface },
                    ]}>
                    <View style={[styles.optionIcon, { borderRadius: radius.md, backgroundColor: colors.surfaceSunken }]}>
                      <Icon name={PATH_LOOKS[id].icon} size={24} color={PATH_LOOKS[id].aura} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong">{p.name}</Text>
                      <Text variant="caption" tone="muted">
                        {p.tagline}
                      </Text>
                    </View>
                    <Icon name={on ? 'check-circle' : 'circle-outline'} size={24} color={on ? PATH_LOOKS[id].aura : colors.textSubtle} />
                  </PressableScale>
                );
              })}
            </View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text variant="title">How should your morning prayer sound?</Text>
            <RadioGroup options={STYLE_OPTIONS} value={style} onChange={setStyle} />
            {style === 'faith' ? (
              <TextField label="Whom do you pray to?" placeholder="e.g. God, Bhagwan, Lord, Allah, Waheguru" value={addressee} onChangeText={setAddressee} />
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <Text variant="title">Start tiny</Text>
            <Text variant="body" tone="muted">
              Pick up to {BEGINNER_MAX_HABITS}. For the first weeks you only do the two-minute version: showing up is the habit. Every one you
              keep gives {panda} power.
            </Text>
            <View style={{ gap: 12 }}>
              {HABIT_TEMPLATES.map((t) => {
                const on = picked.includes(t.name);
                return (
                  <PressableScale
                    key={t.name}
                    onPress={() => {
                      if (on) setPicked(picked.filter((p) => p !== t.name));
                      else if (picked.length < BEGINNER_MAX_HABITS) setPicked([...picked, t.name]);
                      else toast(`Start with ${BEGINNER_MAX_HABITS} at most. Fewer habits, kept, beat many abandoned.`, { icon: 'sprout' });
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${t.name}: ${t.twoMinute}`}
                    style={[
                      styles.option,
                      { borderRadius: radius.lg, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : colors.surface },
                    ]}>
                    <Avatar emoji={t.emoji} color={t.color} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong">
                        {t.name} · {t.weeklyTarget}× a week
                      </Text>
                      <Text variant="caption" tone="muted">
                        Two minutes: {t.twoMinute}
                      </Text>
                    </View>
                    <Icon name={on ? 'check-circle' : 'circle-outline'} size={24} color={on ? colors.primary : colors.textSubtle} />
                  </PressableScale>
                );
              })}
            </View>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <Text variant="title">Reminders & privacy</Text>
            <Card padding={8}>
              <ListItem
                icon="bell-ring-outline"
                title={`Let ${panda} remind you`}
                subtitle="Lessons at the right moment, the morning prayer, gentle habit nudges. Never spam."
                chevron={false}
                trailing={
                  <Switch
                    value={notify}
                    label="Allow reminders"
                    onChange={async (v) => {
                      if (!v) return setNotify(false);
                      if (Platform.OS === 'web') {
                        toast('Reminders are delivered on the Android app', { icon: 'cellphone' });
                        return setNotify(true);
                      }
                      setNotify(await requestNotificationPermission());
                    }}
                  />
                }
              />
              <ListItem
                icon="fingerprint"
                title="Lock the app"
                subtitle="Fingerprint, face or phone PIN"
                chevron={false}
                trailing={
                  <Switch
                    value={lock}
                    label="Lock the app"
                    onChange={async (v) => {
                      if (!v) return setLock(false);
                      const info = await lockAvailability();
                      if (!info.available) {
                        toast(info.reason ?? 'App lock is not available on this phone', { icon: 'information-outline' });
                        return;
                      }
                      setLock(await authenticate());
                    }}
                  />
                }
              />
            </Card>
            <Card variant="tonal" tone="accent">
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Icon name="crown-outline" size={24} color={colors.accent} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="bodyStrong">Everything is free for {TRIAL_DAYS} days</Text>
                  <Text variant="caption" tone="muted">
                    Including {panda}&apos;s AI coach, cards from your notes and voice dictation. Then Premium is {PRICES.annual.perMonthLabel}/month
                    billed yearly, or {PRICES.monthly.label} monthly. Or keep going free with ads. No card needed now.
                  </Text>
                </View>
              </View>
            </Card>
          </>
        ) : null}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1.5 },
  optionIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
