import { DAY_MS } from '@/domain/entitlements';
import { buildDemo } from '@/store/demo';
import { useStore } from '@/store/useStore';
import { aiAccess, aiErrorMessage, askCoach, coachContext, makeCards } from '../ai';

jest.mock('../firebase', () => ({ callFunction: jest.fn(), currentUser: jest.fn(() => null) }));
jest.mock('@/config/env', () => ({ isFirebaseConfigured: () => false, env: {} }));

beforeEach(() => {
  useStore.getState().resetAll();
  useStore.getState().loadDemo(buildDemo());
  useStore.getState().setPlan({ tier: 'trial', trialEndsAt: Date.now() + 5 * DAY_MS, premiumUntil: null });
});

describe('Premium AI access', () => {
  it('is Premium-only', () => {
    useStore.getState().setPlan({ tier: 'trial', trialEndsAt: Date.now() - DAY_MS, premiumUntil: null });
    expect(aiAccess()).toMatchObject({ ok: false, reason: 'premium' });
  });

  it('uses labelled preview answers in development builds without a backend', async () => {
    expect(aiAccess()).toEqual({ ok: true, mode: 'preview' });
    const reply = await askCoach([{ id: '1', role: 'user', text: 'I want to text her', at: 0 }]);
    expect(reply).toMatch(/Preview reply/);
    const deck = await makeCards({ kind: 'text', text: 'Wait 24 hours before buying anything over fifty dollars. Call my brother when I feel lonely at night.' });
    expect(deck.cards.length).toBeGreaterThan(0);
  });

  it('sends the coach only a compact, privacy-minimal context', () => {
    const ctx = coachContext();
    expect(ctx.pandaName).toBe('Bao');
    expect(ctx.path).toBe('warrior');
    expect(ctx.rules.length).toBeLessThanOrEqual(3);
    expect(ctx.rules.every((r) => r.startsWith('If '))).toBe(true);
    // Stories and reasons never leave the phone.
    const json = JSON.stringify(ctx);
    for (const m of Object.values(useStore.getState().mistakes)) {
      if (m.story) expect(json).not.toContain(m.story);
      if (m.why) expect(json).not.toContain(m.why);
    }
  });

  it('turns failures into plain words', () => {
    expect(aiErrorMessage({ code: 'functions/resource-exhausted', message: 'You have used this month’s coach messages.' })).toMatch(/used this month/);
    expect(aiErrorMessage(new Error('boom'))).toBe('Something went wrong. Nothing was counted against your plan.');
  });
});
