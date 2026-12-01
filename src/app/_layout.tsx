import {
  Nunito_500Medium,
  Nunito_500Medium_Italic,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState as RNAppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LockOverlay } from '@/components/LockOverlay';
import { UpsellDialog } from '@/components/Upsell';
import { toDayKey } from '@/domain/dates';
import { effectiveTier, shouldShowLaunchPaywall } from '@/domain/entitlements';
import { leaguedUp } from '@/domain/progression';
import { initAds } from '@/services/ads';
// Importing these modules also defines their background tasks (geofence, refresh) at startup.
import { registerBackgroundRefresh } from '@/services/background';
import { initBilling } from '@/services/billing';
import { onUserChanged } from '@/services/firebase';
import { syncGeofences } from '@/services/geofence';
import { useAppLockDriver, useSecureScreen } from '@/services/lock';
import { setupNotifications, useNotificationResponses, useReminderSync } from '@/services/notifications';
import { prepareOnDeviceAi } from '@/services/onDeviceAi';
import { startSync } from '@/services/sync';
import { useClockDriver, usePlanInfo, useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { SnackbarHost } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Nunito_500Medium,
    Nunito_500Medium_Italic,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const hydrated = useStore((s) => s.hydrated);
  const themeMode = useStore((s) => s.settings.themeMode);
  useClockDriver();

  useEffect(() => {
    if (fontsLoaded && hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={themeMode}>
        <AppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppShell() {
  const { colors, scheme } = useTheme();
  const onboarded = useStore((s) => s.settings.onboarded);
  const secureScreen = useStore((s) => s.settings.secureScreen);
  const circumstances = useStore((s) => s.circumstances);
  const geofencesOn = useStore((s) => s.settings.reminders.geofences);
  const aiPrayer = useStore((s) => s.settings.aiPrayer);
  const { isPremium } = usePlanInfo();
  const recordOpen = useStore((s) => s.recordOpen);
  const markLeagueSeen = useStore((s) => s.markLeagueSeen);
  const lastSeenLeague = useStore((s) => s.progression.lastSeenLeague);
  const league = useProgression().league.id;
  const launchChecked = useRef(false);

  useAppLockDriver(true);
  useSecureScreen(secureScreen);
  useNotificationResponses();
  useReminderSync(onboarded);

  useEffect(() => {
    setupNotifications().catch(() => {});
    registerBackgroundRefresh();
    initAds();
  }, []);

  useEffect(() => {
    if (onboarded) syncGeofences();
  }, [onboarded, circumstances, geofencesOn]);

  // Count the distinct days the app is used (drives the paywall timing and the reminder backoff).
  useEffect(() => {
    recordOpen();
    const sub = RNAppState.addEventListener('change', (state) => {
      if (state === 'active') recordOpen();
    });
    return () => sub.remove();
  }, [recordOpen]);

  // The signature moment: a new league opens the armor-forging celebration.
  useEffect(() => {
    if (!onboarded) return;
    if (!lastSeenLeague) markLeagueSeen(league);
    else if (leaguedUp(lastSeenLeague, league)) router.push('/league-up');
  }, [onboarded, lastSeenLeague, league, markLeagueSeen]);

  // From the 7th day of use, Premium is the first thing shown at launch (at most every 3 days).
  useEffect(() => {
    if (launchChecked.current || !onboarded) return;
    launchChecked.current = true;
    const s = useStore.getState();
    const show = shouldShowLaunchPaywall({
      tier: effectiveTier(s.plan, Date.now()),
      onboarded,
      openDays: s.engagement.openDays,
      today: toDayKey(),
      lastShown: s.engagement.launchPaywallDay,
    });
    if (show) setTimeout(() => router.push('/paywall?source=launch'), 300);
  }, [onboarded]);

  // Trial/Premium: get Gemini Nano ready on supported phones so prayers are written on-device.
  useEffect(() => {
    if (isPremium && aiPrayer) prepareOnDeviceAi().catch(() => {});
  }, [isPremium, aiPrayer]);

  // Cloud: when a user signs in, start sync and link purchases to their account.
  useEffect(() => {
    let stop: (() => void) | null = null;
    const unsubscribe = onUserChanged((user) => {
      stop?.();
      stop = user ? startSync(user.uid) : null;
      initBilling(user?.uid ?? null);
    });
    return () => {
      stop?.();
      unsubscribe();
    };
  }, []);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary },
  };

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="checkin" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="prayer" options={{ animation: 'fade_from_bottom' }} />
        <Stack.Screen name="league-up" options={{ presentation: 'modal', animation: 'fade', gestureEnabled: false }} />
      </Stack>
      <SnackbarHost />
      <UpsellDialog />
      <LockOverlay />
    </NavThemeProvider>
  );
}
