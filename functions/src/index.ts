/**
 * Firebase Cloud Functions for After She Left.
 *
 *  generateDailyPrayer  callable   cloud AI prayer via Claude Haiku 4.5 (Premium; quota enforced server-side)
 *  aiCoach              callable   the panda coach: one reply (Premium, 250 / month)
 *  aiCardsFromNotes     callable   review cards from a photo, PDF (≤ 5 pages) or text (Premium, 30 / month)
 *  aiStructureDictation callable   voice dictation → lesson fields or tidy text (Premium, 150 / month)
 *  onUserCreated        auth       starts the 14-day trial on the server
 *  deleteAccount        callable   erases the user's cloud data and account
 *  revenuecatWebhook    https      subscription events → users/{uid}.plan
 *
 * Secrets: ANTHROPIC_API_KEY, REVENUECAT_WEBHOOK_AUTH (`firebase functions:secrets:set …`).
 */
import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';

initializeApp();
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

export { deleteAccount, onUserCreated } from './account';
export { revenuecatWebhook } from './billing';
export { aiCardsFromNotes, aiCoach, aiStructureDictation } from './ai/features';
export { generateDailyPrayer } from './prayer';
