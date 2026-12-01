import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FlipInEasyX } from 'react-native-reanimated';

import { formatDay } from '@/domain/dates';
import { POWER } from '@/domain/progression';
import { dueCards, dueLessons } from '@/domain/review';
import { useCards, useDecks, useMistakes, useToday } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Button, Card, EmptyState, Icon, PressableScale, ProgressBar, Screen, Text } from '@/ui';

type Item = { kind: 'lesson'; id: string } | { kind: 'card'; id: string };

/** Spaced review: your lessons and the study cards made from your notes, recall then reveal. */
export default function ReviewScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const mistakes = useMistakes();
  const cards = useCards();
  const decks = useDecks();
  const reviewMistake = useStore((s) => s.reviewMistake);
  const reviewCard = useStore((s) => s.reviewCard);
  // Freeze the queue when the session starts, so answering doesn't reshuffle it.
  const [queue] = useState<Item[]>(() => [
    ...dueLessons(mistakes, today).map((m) => ({ kind: 'lesson' as const, id: m.id })),
    ...dueCards(cards, today).map((c) => ({ kind: 'card' as const, id: c.id })),
  ]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const lessonById = useMemo(() => new Map(mistakes.map((m) => [m.id, m])), [mistakes]);
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  // Skip anything deleted since the session started, so the queue can never get stuck.
  let i = index;
  while (i < queue.length && !(queue[i].kind === 'lesson' ? lessonById.get(queue[i].id) : cardById.get(queue[i].id))) i++;
  const item = queue[i];
  const finished = i >= queue.length;
  const lesson = item?.kind === 'lesson' ? lessonById.get(item.id) : undefined;
  const card = item?.kind === 'card' ? cardById.get(item.id) : undefined;

  const answer = (result: 'remembered' | 'forgot') => {
    if (lesson) reviewMistake(lesson.id, result);
    if (card) reviewCard(card.id, result);
    if (result === 'remembered') setRemembered((r) => r + 1);
    setRevealed(false);
    setIndex(i + 1);
  };

  const nextUp = [
    ...mistakes.filter((m) => !m.paused && m.status !== 'archived').map((m) => m.review.nextReviewOn),
    ...cards.map((c) => c.review.nextReviewOn),
  ]
    .filter((d) => d > today)
    .sort()[0];

  return (
    <Screen back closeIcon headerCompact title="Review">
      {queue.length === 0 ? (
        <Card>
          <EmptyState
            icon="check-all"
            title="All caught up"
            message={nextUp ? `Next review on ${formatDay(nextUp, { withWeekday: true })}.` : 'Record a lesson or make cards from your notes to start reviewing.'}
          />
        </Card>
      ) : finished ? (
        <Animated.View entering={FadeIn} style={{ gap: 16 }}>
          <Card>
            <EmptyState
              icon="trophy-outline"
              tone="accent"
              title="Review complete"
              message={`You remembered ${remembered} of ${queue.length}. Remembered ones come back later; the others come back sooner.`}
            />
          </Card>
          <Button label="Done" fullWidth onPress={() => router.back()} />
        </Animated.View>
      ) : lesson || card ? (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <ProgressBar progress={i / queue.length} color={colors.spirit} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" tone="muted">
                {i + 1} of {queue.length}
              </Text>
              <Badge label={`+${lesson ? POWER.reviewStage : POWER.cardStage} power if you remember`} tone="neutral" icon="lightning-bolt" />
            </View>
          </View>
          <PressableScale
            onPress={() => setRevealed(true)}
            disabled={revealed}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Answer shown' : 'Reveal the answer'}
            activeScale={0.99}>
            <Card variant="prayer" padding={24} style={{ minHeight: 320 }}>
              <View style={{ gap: 16, flex: 1 }}>
                <Text variant="overline" tone="muted">
                  {lesson ? 'The mistake' : (deckById.get(card!.deckId)?.title ?? 'Card')}
                </Text>
                <Text variant="title">{lesson ? lesson.title : card!.front}</Text>
                {revealed ? (
                  <Animated.View entering={FlipInEasyX.duration(350)} style={{ gap: 12 }}>
                    <Text variant="overline" tone="primary">
                      {lesson ? 'Your rule' : 'Answer'}
                    </Text>
                    <Text variant="reading">{lesson ? `If ${lesson.solution.ifThen.if}, then ${lesson.solution.ifThen.then}.` : card!.back}</Text>
                    {lesson?.solution.dont ? (
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <Icon name="cancel" size={20} color={colors.danger} />
                        <Text variant="bodyStrong">{lesson.solution.dont}</Text>
                      </View>
                    ) : null}
                  </Animated.View>
                ) : (
                  <View style={{ flex: 1, justifyContent: 'flex-end', gap: 8 }}>
                    <Text variant="body" tone="muted">
                      {lesson ? 'What do you do instead? Say it in your head, then tap to check.' : 'Answer in your head, then tap to check.'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Icon name="gesture-tap" size={20} color={colors.primary} />
                      <Text variant="label" tone="primary">
                        Tap to reveal
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </Card>
          </PressableScale>
          {revealed ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button label="Forgot" icon="refresh" variant="outline" onPress={() => answer('forgot')} style={{ flex: 1 }} fullWidth />
              <Button label="Remembered" icon="check" onPress={() => answer('remembered')} style={{ flex: 1 }} fullWidth />
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
