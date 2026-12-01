import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { requireAi } from '@/components/Upsell';
import { dueCards } from '@/domain/review';
import { PremiumLocked } from '@/features/ai/PremiumLocked';
import { useCards, useDecks, usePlanInfo, useProgression, useToday } from '@/store/hooks';
import { useStore } from '@/store/useStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Accordion, Badge, Button, Card, Dialog, EmptyState, IconButton, Screen, Text } from '@/ui';

/** Study decks made from notes, with what is due today. */
export default function CardsScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const p = useProgression();
  const { isPremium } = usePlanInfo();
  const decks = useDecks();
  const cards = useCards();
  const deleteDeck = useStore((s) => s.deleteDeck);
  const deleteCard = useStore((s) => s.deleteCard);
  const remaining = useStore((s) => s.usage.aiRemaining?.cards);
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const due = useMemo(() => dueCards(cards, today), [cards, today]);
  const byDeck = useMemo(() => {
    const m = new Map<string, typeof cards>();
    for (const c of cards) m.set(c.deckId, [...(m.get(c.deckId) ?? []), c]);
    return m;
  }, [cards]);
  const sorted = [...decks].sort((a, b) => b.createdAt - a.createdAt);

  if (!isPremium && decks.length === 0) {
    return (
      <Screen back title="Study cards">
        <PremiumLocked
          title="Turn your notes into cards"
          message={`Snap a page, upload a PDF or paste text. ${p.pandaName} writes review questions that come back right before you would forget them.`}
        />
      </Screen>
    );
  }

  return (
    <Screen
      back
      title="Study cards"
      subtitle={typeof remaining === 'number' ? `${remaining} uploads left this month` : 'Made from your notes'}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button label="New from notes" icon="plus" variant="tonal" style={{ flex: 1 }} fullWidth onPress={() => requireAi('cards') && router.push('/cards/new')} />
          <Button label={due.length ? `Review ${due.length}` : 'All reviewed'} icon="cards-outline" style={{ flex: 1 }} fullWidth disabled={!due.length} onPress={() => router.push('/review')} />
        </View>
      }>
      {sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon="cards-outline"
            title="No cards yet"
            message="Make your first deck from a photo of your notes, a PDF or text."
            action="Make cards"
            onAction={() => requireAi('cards') && router.push('/cards/new')}
          />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {sorted.map((d) => {
            const list = byDeck.get(d.id) ?? [];
            const dueHere = list.filter((c) => due.includes(c)).length;
            return (
              <Card key={d.id} padding={8}>
                <Accordion
                  expanded={open === d.id}
                  onToggle={() => setOpen(open === d.id ? null : d.id)}
                  label={d.title}
                  header={
                    <View style={{ gap: 4 }}>
                      <Text variant="bodyStrong">{d.title}</Text>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <Text variant="caption" tone="muted">
                          {list.length} cards
                        </Text>
                        {dueHere ? <Badge label={`${dueHere} due`} tone="primary" /> : null}
                      </View>
                    </View>
                  }>
                  <View style={{ gap: 8 }}>
                    {list.map((c) => (
                      <View key={c.id} style={{ flexDirection: 'row', gap: 8, paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <View style={{ flex: 1, gap: 2, paddingTop: 8 }}>
                          <Text variant="label">{c.front}</Text>
                          <Text variant="caption" tone="muted">
                            {c.back}
                          </Text>
                        </View>
                        <IconButton icon="close" label="Delete card" size={36} onPress={() => deleteCard(c.id)} />
                      </View>
                    ))}
                    <Button label="Delete deck" icon="delete-outline" variant="danger" size="sm" onPress={() => setConfirm(d.id)} />
                  </View>
                </Accordion>
              </Card>
            );
          })}
        </View>
      )}
      <Dialog
        visible={!!confirm}
        onClose={() => setConfirm(null)}
        icon="delete-outline"
        title="Delete this deck?"
        message="Its cards are removed from your reviews. Your power stays."
        confirmLabel="Delete"
        destructive
        cancelLabel="Keep"
        onConfirm={() => confirm && deleteDeck(confirm)}
      />
    </Screen>
  );
}
