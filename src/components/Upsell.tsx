import { router } from 'expo-router';
import { create } from 'zustand';

import { LIMIT_LABELS, formatLimit } from '@/domain/entitlements';
import { aiAccess, type AiFeature } from '@/services/ai';
import type { ActionResult } from '@/store/types';
import { useStore } from '@/store/useStore';
import { Dialog, toast } from '@/ui';

/**
 * One dialog for every limit the app enforces: free-tier limits ("upgrade or pause one") and
 * beginner mode ("master these first").
 */

interface UpsellState {
  result: Exclude<ActionResult, { ok: true }> | null;
  feature: AiFeature | null;
  show: (r: Exclude<ActionResult, { ok: true }>) => void;
  showFeature: (f: AiFeature) => void;
  hide: () => void;
}

export const useUpsell = create<UpsellState>((set) => ({
  result: null,
  feature: null,
  show: (result) => set({ result, feature: null }),
  showFeature: (feature) => set({ feature, result: null }),
  hide: () => set({ result: null, feature: null }),
}));

const FEATURE_COPY: Record<AiFeature, (panda: string) => { title: string; message: string; icon: 'forum-outline' | 'cards-outline' | 'microphone-outline' }> = {
  coach: (p) => ({
    title: `Talk it through with ${p}`,
    message: `${p}'s AI coach is part of Premium: 250 messages a month for urges, plans and bad nights, in your path's voice.`,
    icon: 'forum-outline',
  }),
  cards: (p) => ({
    title: 'Turn your notes into cards',
    message: `Snap a page or upload a PDF and ${p} makes review cards. Part of Premium: 30 uploads a month.`,
    icon: 'cards-outline',
  }),
  dictation: (p) => ({
    title: "Speak, don't type",
    message: `Say what happened and ${p} turns it into a lesson with an if–then plan. Part of Premium: 150 a month.`,
    icon: 'microphone-outline',
  }),
};

/**
 * Gate for every Premium AI entry point. Returns true when the user can go ahead; otherwise
 * shows the right explanation (upgrade, sign in, or not available) and returns false.
 */
export function requireAi(feature: AiFeature): boolean {
  const access = aiAccess();
  if (access.ok) return true;
  if (access.reason === 'premium') useUpsell.getState().showFeature(feature);
  else if (access.reason === 'sign-in') {
    toast(access.message, { icon: 'account-key-outline', actionLabel: 'Sign in', onAction: () => router.push('/settings/account') });
  } else toast(access.message, { icon: 'information-outline' });
  return false;
}

/** Returns true when the action succeeded; otherwise explains the limit. */
export function handleResult(result: ActionResult): result is { ok: true; id: string } {
  if (result.ok) return true;
  useUpsell.getState().show(result);
  return false;
}

export function UpsellDialog() {
  const { result, feature, hide } = useUpsell();
  const panda = useStore((s) => s.settings.pandaName) || 'Bao';
  if (feature) {
    const copy = FEATURE_COPY[feature](panda);
    return (
      <Dialog
        visible
        onClose={hide}
        icon={copy.icon}
        tone="accent"
        title={copy.title}
        message={copy.message}
        confirmLabel="See Premium"
        onConfirm={() => router.push('/paywall')}
        cancelLabel="Not now"
      />
    );
  }
  if (!result) return null;
  if (result.reason === 'beginner') {
    return (
      <Dialog
        visible
        onClose={hide}
        icon="sprout"
        tone="primary"
        title="Master these first"
        message={`In beginner mode you build consistency with ${result.limit} small habits before adding more. Keep showing up: more habits unlock after 14 days at 80% or after 21 days.`}
        confirmLabel="Got it"
      />
    );
  }
  return (
    <Dialog
      visible
      onClose={hide}
      icon="crown-outline"
      tone="accent"
      title={`You've reached ${formatLimit(result.limit)} ${LIMIT_LABELS[result.key]}`}
      message={`The free plan keeps things focused. Premium gives ${panda} full power: unlimited habits, goals and lessons, the AI coach and no ads. Or pause something to make room.`}
      confirmLabel="See Premium"
      onConfirm={() => router.push('/paywall')}
      cancelLabel="Not now"
    />
  );
}
