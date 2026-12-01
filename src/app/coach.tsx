import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';

import { requireAi } from '@/components/Upsell';
import { DictationSheet } from '@/features/ai/Dictation';
import { PremiumLocked } from '@/features/ai/PremiumLocked';
import { Panda } from '@/features/panda/Panda';
import { aiAccess, aiErrorMessage, askCoach } from '@/services/ai';
import { usePlanInfo, useProgression } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Chip, Dialog, IconButton, Screen, Text, TextField, toast } from '@/ui';

const STARTERS = ['I want to text her right now', 'Help me plan tomorrow', 'I slipped today', 'Why do I keep doing this?'];

/** Talk to the panda: an AI coach for urges, plans and bad nights, in the voice of its path. */
export default function CoachScreen() {
  const { colors, radius } = useTheme();
  const p = useProgression();
  const { isPremium } = usePlanInfo();
  const messages = useStore((s) => s.coach);
  const addCoachMessage = useStore((s) => s.addCoachMessage);
  const clearCoach = useStore((s) => s.clearCoach);
  const remaining = useStore((s) => s.usage.aiRemaining?.coach);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const access = aiAccess();
  const preview = access.ok && access.mode === 'preview';

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || thinking || !requireAi('coach')) return;
    setDraft('');
    addCoachMessage('user', t);
    setThinking(true);
    try {
      const reply = await askCoach(useStore.getState().coach);
      addCoachMessage('assistant', reply);
    } catch (e) {
      toast(aiErrorMessage(e), { icon: 'alert-circle-outline' });
    } finally {
      setThinking(false);
    }
  };

  if (!isPremium) {
    return (
      <Screen back title={`Talk to ${p.pandaName}`}>
        <PremiumLocked
          title={`Talk it through with ${p.pandaName}`}
          message={`When the urge hits at 2 AM, when you slipped, or when you need a plan for tomorrow, ${p.pandaName} answers in your ${p.pathInfo?.name.toLowerCase() ?? 'own'} voice and reminds you of your own rules.`}
        />
      </Screen>
    );
  }

  const footer = (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <TextField
            placeholder={`Tell ${p.pandaName} what's going on`}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={2000}
            accessibilityLabel="Message"
          />
        </View>
        <IconButton icon="microphone-outline" label="Dictate a message" variant="tonal" size={48} onPress={() => requireAi('dictation') && setDictating(true)} />
        <IconButton icon="send" label="Send" variant="filled" size={48} disabled={!draft.trim() || thinking} onPress={() => send(draft)} />
      </View>
      <Text variant="caption" tone="subtle" align="center">
        {p.pandaName} is an AI companion, not a therapist. In an emergency, call your local emergency number.
        {typeof remaining === 'number' ? ` · ${remaining} messages left this month` : ''}
      </Text>
    </View>
  );

  return (
    <Screen
      back
      scroll={false}
      title={`Talk to ${p.pandaName}`}
      subtitle={preview ? 'Preview: replies are simulated until Firebase is configured' : `${p.pathInfo?.name ?? 'Companion'} voice`}
      right={messages.length ? <IconButton icon="delete-outline" label="Clear conversation" variant="tonal" size={40} onPress={() => setConfirmClear(true)} /> : undefined}
      contentStyle={{ flex: 1 }}
      footer={footer}>
      <ScrollView
        ref={scroller}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {messages.length === 0 ? (
          <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
            <Panda league={p.league.id} path={p.path} mood={p.panda.mood} energy={p.panda.energy} size={150} name={p.pandaName} />
            <Text variant="h3" align="center">
              I am here. What is going on?
            </Text>
            <Text variant="body" tone="muted" align="center">
              Tell me about an urge, a slip, or tomorrow. I know your rules and your goal.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 }}>
              {STARTERS.map((s) => (
                <Chip key={s} label={s} onPress={() => send(s)} />
              ))}
            </View>
          </Animated.View>
        ) : (
          messages.map((m) =>
            m.role === 'user' ? (
              <Animated.View key={m.id} entering={FadeInUp.duration(200)} style={[styles.bubble, styles.mine, { backgroundColor: colors.primarySoft, borderRadius: radius.lg }]}>
                <Text variant="body">{m.text}</Text>
              </Animated.View>
            ) : (
              <Animated.View key={m.id} entering={FadeInUp.duration(250)} style={styles.theirsRow}>
                <Panda league={p.league.id} path={p.path} mood="happy" size={36} animated={false} name={p.pandaName} />
                <View style={[styles.bubble, { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderColor: colors.border, borderWidth: 1 }]}>
                  <Text variant="body">{m.text}</Text>
                </View>
              </Animated.View>
            ),
          )
        )}
        {thinking ? (
          <View style={styles.theirsRow}>
            <Panda league={p.league.id} path={p.path} mood="ready" size={36} name={p.pandaName} />
            <Text variant="quote" tone="muted">
              {p.pandaName} is thinking…
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <DictationSheet
        visible={dictating}
        onClose={() => setDictating(false)}
        title={`Talk to ${p.pandaName}`}
        doneLabel="Send"
        onDone={(text) => send(text)}
      />
      <Dialog
        visible={confirmClear}
        onClose={() => setConfirmClear(false)}
        icon="delete-outline"
        title="Clear this conversation?"
        message="It is stored only on this phone. Your lessons, goals and habits are not affected."
        confirmLabel="Clear"
        destructive
        cancelLabel="Keep"
        onConfirm={clearCoach}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: 16, paddingVertical: 12, maxWidth: '88%' },
  mine: { alignSelf: 'flex-end' },
  theirsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
});
