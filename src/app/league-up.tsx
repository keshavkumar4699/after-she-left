import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';

import { PATHS } from '@/domain/progression';
import { LeagueEmblem } from '@/features/panda/LeagueBits';
import { Panda } from '@/features/panda/Panda';
import { haptics } from '@/services/haptics';
import { useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { METALS } from '@/theme/league';
import { useTheme } from '@/theme/ThemeProvider';
import { Button, Card, Screen, Text } from '@/ui';

/**
 * The signature moment: the panda forges its new armor. Calm everywhere else; this is the one
 * screen people want to screenshot.
 */
export default function LeagueUpScreen() {
  const { colors } = useTheme();
  const p = useProgression();
  const markLeagueSeen = useStore((s) => s.markLeagueSeen);
  const metal = METALS[p.league.id];
  const ability = p.path ? PATHS[p.path].abilities[p.league.id] : null;

  useEffect(() => {
    haptics.success();
    markLeagueSeen(p.league.id);
  }, [markLeagueSeen, p.league.id]);

  const share = () =>
    Share.share({
      message: `${p.pandaName} just earned ${metal.name.toLowerCase()} armor. ${p.power.total} power from promises kept. #AfterSheLeft`,
    }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={[metal.dark, colors.bg, colors.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <Screen
        closeIcon
        back
        headerCompact
        transparent
        footer={
          <View style={{ gap: 8 }}>
            <Button label="Share this moment" icon="share-variant-outline" variant="outline" fullWidth onPress={share} />
            <Button label="Keep going" size="lg" fullWidth onPress={() => router.back()} />
          </View>
        }>
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
          <Animated.View entering={FadeIn.duration(500)}>
            <Text variant="overline" style={{ color: metal.light }}>
              New league
            </Text>
          </Animated.View>
          <Animated.View entering={ZoomIn.springify().damping(12).delay(150)}>
            <Panda league={p.league.id} path={p.path} mood="radiant" energy={1} size={240} name={p.pandaName} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(500)} style={{ alignItems: 'center', gap: 8 }}>
            <LeagueEmblem league={p.league.id} size={44} />
            <Text variant="display" align="center">
              {p.pandaName} earned {metal.name.toLowerCase()} armor
            </Text>
            <Text variant="body" tone="muted" align="center" style={{ maxWidth: 320 }}>
              {p.power.total.toLocaleString()} power, every point from a promise you kept. This armor is proof.
            </Text>
          </Animated.View>
          {ability ? (
            <Animated.View entering={FadeInDown.delay(800)} style={{ alignSelf: 'stretch' }}>
              <Card variant="outlined" style={{ borderColor: metal.base }}>
                <Text variant="overline" tone="muted">
                  New ability
                </Text>
                <Text variant="h3" style={{ marginTop: 4 }}>
                  {ability.name}
                </Text>
                <Text variant="body" tone="muted">
                  {ability.description}
                </Text>
              </Card>
            </Animated.View>
          ) : null}
        </View>
      </Screen>
    </View>
  );
}
