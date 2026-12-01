import { router } from 'expo-router';
import { View } from 'react-native';

import { useProgression } from '@/store/hooks';
import { Button, PressableScale, RollingNumber, Text } from '@/ui';
import { LeagueEmblem, MetalFrame, PowerBar } from './LeagueBits';
import { Panda } from './Panda';

/** The panda's home on Today: who it is, how it feels, and how close the next armor is. */
export function PandaHero() {
  const p = useProgression();
  return (
    <MetalFrame league={p.league.id} padding={16}>
      <PressableScale
        onPress={() => router.push('/league')}
        accessibilityRole="button"
        accessibilityLabel={`${p.pandaName}, ${p.league.name} league, ${p.power.total} power. ${p.line} Open league`}
        activeScale={0.98}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Panda league={p.league.id} path={p.path} mood={p.panda.mood} energy={p.panda.energy} size={108} name={p.pandaName} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LeagueEmblem league={p.league.id} size={20} />
              <Text variant="overline" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
                {p.league.name}
                {p.pathInfo ? ` · ${p.pathInfo.name}` : ''}
              </Text>
            </View>
            <Text variant="h3">{p.pandaName}</Text>
            <Text variant="quote" tone="muted" numberOfLines={3} style={{ fontSize: 15, lineHeight: 21 }}>
              “{p.line}”
            </Text>
            <Button
              label={`Talk to ${p.pandaName}`}
              icon="forum-outline"
              size="sm"
              variant="tonal"
              onPress={() => router.push('/coach')}
              style={{ alignSelf: 'flex-start', marginTop: 4 }}
            />
          </View>
        </View>
        <View style={{ gap: 8, marginTop: 12 }}>
          <PowerBar league={p.league.id} progress={p.progress} />
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text variant="label">
              <RollingNumber variant="label" value={p.power.total} /> power
            </Text>
            <Text variant="caption" tone="muted">
              {p.next ? `${p.toNext} to ${p.next.armor.toLowerCase()}` : 'Diamond: the highest league'}
            </Text>
          </View>
        </View>
      </PressableScale>
    </MetalFrame>
  );
}
