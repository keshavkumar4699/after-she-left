import { router } from 'expo-router';
import { View } from 'react-native';

import { Panda } from '@/features/panda/Panda';
import { useProgression } from '@/store/hooks';
import { Button, Card, Text } from '@/ui';

/** Shown in place of a Premium AI screen: what it does, said by the panda, and one way forward. */
export function PremiumLocked({ title, message, cta = 'See Premium' }: { title: string; message: string; cta?: string }) {
  const p = useProgression();
  return (
    <Card padding={24}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Panda league={p.league.id} path={p.path} mood="ready" energy={p.panda.energy} size={140} name={p.pandaName} />
        <Text variant="h2" align="center">
          {title}
        </Text>
        <Text variant="body" tone="muted" align="center">
          {message}
        </Text>
        <Button label={cta} icon="crown" fullWidth onPress={() => router.push('/paywall')} style={{ marginTop: 8 }} />
      </View>
    </Card>
  );
}
