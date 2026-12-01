import Anthropic from '@anthropic-ai/sdk';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError } from 'firebase-functions/v2/https';

import { aiMonthlyLimit, effectiveTier, monthKey, nextAiUsage, type AiFeature, type AiUsage, type ServerPlan } from '../plans';

export const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

/**
 * The cloud model for every AI feature: fast, cheap ($1 / $5 per million tokens) and supports
 * images, PDFs and structured outputs.
 */
export const CLOUD_MODEL = 'claude-haiku-4-5';

const FEATURE_LABEL: Record<AiFeature, string> = {
  coach: 'coach messages',
  cards: 'note uploads',
  dictation: 'voice dictations',
};

export function client(): Anthropic {
  return new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
}

/**
 * Reserve one use of a Premium AI feature for this month (transaction). Returns a refund to
 * call if generation fails, so failed requests never count against the user.
 */
export async function reserveAi(uid: string, feature: AiFeature): Promise<{ remaining: number; refund: () => Promise<void> }> {
  const now = Date.now();
  const month = monthKey(now);
  const db = getFirestore();
  const userRef = db.doc(`users/${uid}`);
  const createdAt = Date.parse((await getAuth().getUser(uid)).metadata.creationTime);
  let remaining = 0;
  await db.runTransaction(async (tx) => {
    const data = (await tx.get(userRef)).data() ?? {};
    const tier = effectiveTier(data.plan as ServerPlan | undefined, now, createdAt);
    const decision = nextAiUsage((data.usage?.ai ?? undefined) as AiUsage | undefined, feature, month, aiMonthlyLimit(tier, feature));
    if (!decision.ok) {
      throw decision.reason === 'premium'
        ? new HttpsError('permission-denied', 'This is part of Premium.')
        : new HttpsError('resource-exhausted', `You have used this month's ${FEATURE_LABEL[feature]}. They reset on the 1st.`);
    }
    tx.set(userRef, { usage: { ai: decision.next } }, { merge: true });
    remaining = decision.remaining;
  });
  const refund = () =>
    userRef
      .set({ usage: { ai: { [feature]: FieldValue.increment(-1) } } }, { merge: true })
      .then(() => undefined)
      .catch((e) => logger.warn('AI quota refund failed', { feature, e }));
  return { remaining, refund };
}

/** Maps any failure to an HttpsError the app can show, most specific first. */
export function toHttpsError(e: unknown, what: string): HttpsError {
  if (e instanceof HttpsError) return e;
  if (e instanceof Anthropic.BadRequestError) {
    logger.warn('Claude rejected the request', { what, message: e.message });
    return new HttpsError('invalid-argument', 'That file could not be read. Try a clearer photo or a smaller PDF.');
  }
  if (e instanceof Anthropic.RateLimitError) return new HttpsError('resource-exhausted', 'Busy right now. Try again in a minute.');
  if (e instanceof Anthropic.APIError) {
    logger.error('Claude API error', { what, status: e.status, message: e.message });
    return new HttpsError('unavailable', 'The AI service is unavailable right now.');
  }
  logger.error(`${what} failed`, e);
  return new HttpsError('internal', 'Something went wrong. Nothing was counted against your plan.');
}

/** Checks the stop reason and returns the first text block, or throws a clear HttpsError. */
export function textOf(response: Anthropic.Message): string {
  if (response.stop_reason === 'refusal') throw new HttpsError('failed-precondition', 'That could not be answered. Try putting it another way.');
  if (response.stop_reason === 'max_tokens') throw new HttpsError('internal', 'The answer was cut off. Please try again.');
  const text = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '';
  if (!text.trim()) throw new HttpsError('internal', 'The answer was empty. Please try again.');
  return text;
}

export function requireUid(uid: string | undefined): string {
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to use AI features.');
  return uid;
}
