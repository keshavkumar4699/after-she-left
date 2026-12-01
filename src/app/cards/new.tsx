import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { requireAi } from '@/components/Upsell';
import { Panda } from '@/features/panda/Panda';
import { aiErrorMessage, makeCards, type CardDraft, type NotesSource } from '@/services/ai';
import { pickPdf, pickPhoto, type PickResult } from '@/services/notesInput';
import { useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Button, Card, Icon, IconButton, PressableScale, Screen, Text, TextField, toast, type IconName } from '@/ui';

type Phase = { kind: 'pick' } | { kind: 'reading' } | { kind: 'review'; title: string; cards: CardDraft[]; source: NotesSource['kind'] };

/** Notes → review cards: photo, PDF or pasted text in; editable cards out. */
export default function NewCardsScreen() {
  const { colors, radius } = useTheme();
  const p = useProgression();
  const addDeck = useStore((s) => s.addDeck);
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);

  const run = async (picked: PickResult | { ok: true; source: NotesSource; label: string }) => {
    if (!picked.ok) {
      if (picked.error) toast(picked.error, { icon: 'information-outline' });
      return;
    }
    setPhase({ kind: 'reading' });
    try {
      const res = await makeCards(picked.source);
      setPhase({ kind: 'review', title: res.deckTitle, cards: res.cards, source: picked.source.kind });
    } catch (e) {
      toast(aiErrorMessage(e), { icon: 'alert-circle-outline' });
      setPhase({ kind: 'pick' });
    }
  };

  const start = (fn: () => Promise<PickResult>) => async () => {
    if (!requireAi('cards')) return;
    await run(await fn());
  };

  if (phase.kind === 'reading') {
    return (
      <Screen back title="Making cards">
        <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
          <Panda league={p.league.id} path={p.path} mood="determined" energy={1} size={180} name={p.pandaName} />
          <Text variant="h3">{p.pandaName} is reading your notes…</Text>
          <Text variant="body" tone="muted" align="center">
            This takes a few seconds. The cards will come back to you at the right time to stick.
          </Text>
        </Animated.View>
      </Screen>
    );
  }

  if (phase.kind === 'review') {
    const save = () => {
      if (phase.cards.length === 0) return;
      addDeck({ title: phase.title.trim() || 'My notes', source: phase.source, cards: phase.cards });
      toast(`${phase.cards.length} cards saved. First review tomorrow.`, { icon: 'cards-outline' });
      router.replace('/cards');
    };
    return (
      <Screen
        back
        title="Your new cards"
        subtitle="Remove any you don't need. Each one you remember gives your panda power."
        footer={<Button label={`Save ${phase.cards.length} cards`} icon="check" fullWidth disabled={!phase.cards.length} onPress={save} />}>
        <View style={{ gap: 12 }}>
          <TextField label="Deck name" value={phase.title} onChangeText={(t) => setPhase({ ...phase, title: t })} maxLength={60} />
          {phase.cards.map((c, i) => (
            <Animated.View key={`${i}-${c.front}`} entering={FadeInDown.delay(40 * i)}>
              <Card>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text variant="bodyStrong">{c.front}</Text>
                    <Text variant="body" tone="muted">
                      {c.back}
                    </Text>
                  </View>
                  <IconButton
                    icon="close"
                    label={`Remove card ${i + 1}`}
                    size={36}
                    onPress={() => setPhase({ ...phase, cards: phase.cards.filter((_, j) => j !== i) })}
                  />
                </View>
              </Card>
            </Animated.View>
          ))}
        </View>
      </Screen>
    );
  }

  const options: { icon: IconName; title: string; text: string; onPress: () => void }[] = [
    { icon: 'camera-outline', title: 'Take a photo', text: 'A page of a notebook, a whiteboard, a book', onPress: start(() => pickPhoto('camera')) },
    { icon: 'image-outline', title: 'Choose a photo', text: 'From your gallery', onPress: start(() => pickPhoto('library')) },
    { icon: 'file-document-outline', title: 'Upload a PDF', text: 'Up to 5 pages', onPress: start(pickPdf) },
    { icon: 'text-box-outline', title: 'Paste or type notes', text: 'Anything you want to remember', onPress: () => requireAi('cards') && setTyping(true) },
  ];

  return (
    <Screen
      back
      title="Cards from your notes"
      subtitle={`${p.pandaName} turns notes into questions that come back at the right time, so they stick.`}
      footer={
        typing ? (
          <Button
            label="Make cards"
            icon="auto-fix"
            fullWidth
            disabled={text.trim().length < 40}
            onPress={() => run({ ok: true, source: { kind: 'text', text: text.trim() }, label: 'Text' })}
          />
        ) : undefined
      }>
      {typing ? (
        <TextField
          label="Your notes"
          placeholder="Paste or type at least a few sentences"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={20000}
          showCounter
          autoFocus
        />
      ) : (
        <View style={{ gap: 12 }}>
          {options.map((o) => (
            <PressableScale
              key={o.title}
              onPress={o.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${o.title}: ${o.text}`}
              style={[styles.option, { borderRadius: radius.lg, borderColor: colors.border, backgroundColor: colors.surface }]}>
              <View style={[styles.icon, { borderRadius: radius.md, backgroundColor: colors.primarySoft }]}>
                <Icon name={o.icon} size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{o.title}</Text>
                <Text variant="caption" tone="muted">
                  {o.text}
                </Text>
              </View>
              <Icon name="chevron-right" size={22} color={colors.textSubtle} />
            </PressableScale>
          ))}
          <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>
            Your notes are sent once to make the cards and are not stored on our servers. The cards are saved in your app.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
