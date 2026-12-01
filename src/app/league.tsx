import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { powerInsight } from '@/domain/insights';
import { LEAGUES, leagueIndex, PATH_IDS, PATHS, POWER } from '@/domain/progression';
import { LeagueEmblem, MetalFrame, PowerBar } from '@/features/panda/LeagueBits';
import { Panda } from '@/features/panda/Panda';
import { useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { METALS, PATH_LOOKS } from '@/theme/league';
import { useTheme } from '@/theme/ThemeProvider';
import { BottomSheet, Button, Card, Icon, PressableScale, RollingNumber, Screen, SectionHeader, Text, toast } from '@/ui';

const EARN: { icon: 'check-circle-outline' | 'shield-check-outline' | 'lightbulb-on-outline' | 'cards-outline' | 'hands-pray' | 'flag-checkered'; label: string; points: number }[] = [
  { icon: 'check-circle-outline', label: 'Keep a habit', points: POWER.habitDone },
  { icon: 'shield-check-outline', label: 'Check in after a hard moment (avoided)', points: POWER.avoided },
  { icon: 'shield-check-outline', label: 'Check in honestly after a slip', points: POWER.honestCheckin },
  { icon: 'lightbulb-on-outline', label: 'Write down a lesson', points: POWER.lessonRecorded },
  { icon: 'cards-outline', label: 'Remember a lesson in review', points: POWER.reviewStage },
  { icon: 'hands-pray', label: 'Start the day with your prayer', points: POWER.prayerDay },
  { icon: 'flag-checkered', label: 'Reach a goal milestone', points: POWER.milestone },
];

/** The panda's league: hero number, what it means, every armor ahead, and the path. */
export default function LeagueScreen() {
  const { colors, radius } = useTheme();
  const p = useProgression();
  const updateSettings = useStore((s) => s.updateSettings);
  const [choosing, setChoosing] = useState(false);
  const current = leagueIndex(p.league.id);
  const metal = METALS[p.league.id];

  return (
    <Screen back title={`${p.pandaName}'s league`} subtitle="Every promise you keep becomes armor.">
      <View style={{ gap: 24 }}>
        <MetalFrame league={p.league.id} padding={0}>
          <LinearGradient colors={[colors.surface, colors.surfaceSunken]} style={{ alignItems: 'center', paddingTop: 16, paddingBottom: 20, paddingHorizontal: 20, gap: 8 }}>
            <Panda league={p.league.id} path={p.path} mood={p.panda.mood} energy={p.panda.energy} size={200} name={p.pandaName} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LeagueEmblem league={p.league.id} size={28} />
              <Text variant="h2">{p.league.name} league</Text>
            </View>
            <RollingNumber variant="hero" value={p.power.total} />
            <Text variant="label" tone="muted" style={{ marginTop: -8 }}>
              power
            </Text>
            <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
              <PowerBar league={p.league.id} progress={p.progress} height={14} />
              <Text variant="caption" tone="muted" align="center">
                {p.next ? `${p.toNext} more power to ${p.next.armor.toLowerCase()}` : `${p.pandaName} wears diamond armor: the highest league.`}
              </Text>
            </View>
          </LinearGradient>
        </MetalFrame>

        <Card variant="tonal" tone="spirit">
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="lightning-bolt" size={22} color={colors.spirit} />
            <Text variant="body" style={{ flex: 1 }}>
              {powerInsight(p.power)}
            </Text>
          </View>
        </Card>

        <View>
          <SectionHeader title="Armor ahead" />
          <View style={{ gap: 12 }}>
            {LEAGUES.map((l, i) => {
              const earned = i <= current;
              const ability = p.path ? PATHS[p.path].abilities[l.id] : null;
              return (
                <Card key={l.id} variant={i === current ? 'outlined' : 'filled'} style={i === current ? { borderColor: metal.base } : undefined}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: earned ? 1 : 0.75 }}>
                    <LeagueEmblem league={l.id} size={36} locked={!earned} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text variant="bodyStrong">{l.armor}</Text>
                        <Text variant="caption" tone={earned ? 'primary' : 'muted'}>
                          {earned ? (i === current ? 'Wearing' : 'Earned') : `${l.min.toLocaleString()} power`}
                        </Text>
                      </View>
                      {ability ? (
                        <Text variant="caption" tone="muted">
                          <Text variant="caption" style={{ color: colors.text }}>
                            {ability.name}:{' '}
                          </Text>
                          {ability.description}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        </View>

        <View>
          <SectionHeader title="How to earn power" />
          <Card padding={8}>
            {EARN.map((e) => (
              <View key={e.label} style={styles.earnRow}>
                <Icon name={e.icon} size={20} color={colors.primary} />
                <Text variant="body" style={{ flex: 1 }}>
                  {e.label}
                </Text>
                <Text variant="label" tone="primary">
                  +{e.points}
                </Text>
              </View>
            ))}
          </Card>
          <Text variant="caption" tone="muted" style={{ marginTop: 8 }}>
            Power comes from what you actually did, so it can never be lost by a bad day: a slip only means the next step is small.
          </Text>
        </View>

        <View>
          <SectionHeader title="Path" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.pathIcon, { borderRadius: radius.md, backgroundColor: colors.surfaceSunken }]}>
                <Icon name={p.path ? PATH_LOOKS[p.path].icon : 'compass-outline'} size={24} color={p.path ? PATH_LOOKS[p.path].aura : colors.textMuted} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{p.pathInfo ? p.pathInfo.name : 'No path chosen'}</Text>
                <Text variant="caption" tone="muted">
                  {p.pathInfo ? p.pathInfo.tagline : `Choose how ${p.pandaName} grows and talks to you.`}
                </Text>
              </View>
              <Button label={p.path ? 'Change' : 'Choose'} size="sm" variant="tonal" onPress={() => setChoosing(true)} />
            </View>
          </Card>
        </View>
      </View>

      <BottomSheet visible={choosing} onClose={() => setChoosing(false)} title={`${p.pandaName}'s path`} subtitle="Your power and armor stay. The abilities and voice change.">
        <View style={{ gap: 12 }}>
          {PATH_IDS.map((id) => {
            const on = p.path === id;
            return (
              <PressableScale
                key={id}
                onPress={() => {
                  updateSettings({ path: id });
                  setChoosing(false);
                  toast(`${p.pandaName} follows the ${PATHS[id].name} path now`, { icon: PATH_LOOKS[id].icon });
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${PATHS[id].name}: ${PATHS[id].tagline}`}
                style={[styles.option, { borderRadius: radius.lg, borderColor: on ? PATH_LOOKS[id].aura : colors.border }]}>
                <Icon name={PATH_LOOKS[id].icon} size={24} color={PATH_LOOKS[id].aura} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{PATHS[id].name}</Text>
                  <Text variant="caption" tone="muted">
                    {PATHS[id].tagline}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  earnRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 8 },
  pathIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1.5 },
});
