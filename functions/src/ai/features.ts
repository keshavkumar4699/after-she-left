import type Anthropic from '@anthropic-ai/sdk';
import { logger } from 'firebase-functions';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { ANTHROPIC_API_KEY, client, CLOUD_MODEL, requireUid, reserveAi, textOf, toHttpsError } from './common';
import {
  CARDS_JSON_SCHEMA,
  CardsOutputSchema,
  CardsRequestSchema,
  countPdfPages,
  DictationRequestSchema,
  LESSON_JSON_SCHEMA,
  LessonOutputSchema,
  MAX_PDF_PAGES,
  TIDY_JSON_SCHEMA,
  TidyOutputSchema,
  toCards,
  toLesson,
  type CoachRequest,
  CoachRequestSchema,
} from './schemas';

const VOICES: Record<NonNullable<CoachRequest['context']['path']>, string> = {
  warrior: 'direct, brave and protective; short sentences; habits are training and slips are battles you get up from',
  mage: 'curious, wise and warm; small metaphors of sparks and spells; lessons become knowledge',
  monk: 'calm, gentle and grounded; simple words; breath, presence and self-compassion',
  ranger: 'practical, focused and encouraging; trails, aim and the next checkpoint; goals become plans',
};

/** Stable part of the coach's system prompt (the per-person context is appended after it). */
const COACH_RULES = `You are a small panda companion inside a personal-growth app. The person is rebuilding their life after a breakup or a hard season: they record mistakes and the if–then rules they learned from them, build small habits, and keep goals written as if already achieved. Your power grows when they keep promises to themselves.

How to help:
- Listen first. Name what they feel in one short sentence.
- When they are tempted to repeat a mistake, remind them of their own if–then rule from "rules", in their words, and suggest the smallest action they can take in the next ten minutes.
- When they slipped, be kind: a slip is a lesson, not a verdict. Help them decide what to do next time.
- When they plan, turn it into one tiny, specific step with a time and a place.
- Never shame, moralise or diagnose. You are not a therapist or a doctor; for medical, legal or money decisions, encourage them to talk to a professional.
- Never help them contact, check on, monitor or pressure an ex, and never encourage revenge.
- If they mention self-harm, suicide or being in danger, answer with warmth, ask them to contact local emergency services or a crisis line now and to reach out to someone they trust, and keep the rest short.

Style: at most 120 words, short paragraphs, plain words, no lists unless they ask, no emojis. Never say you are an AI model or mention the app. End with one small, concrete next step or one gentle question.`;

function coachSystem(ctx: CoachRequest['context']): string {
  const voice = ctx.path ? VOICES[ctx.path] : 'warm, steady and kind';
  const about = {
    league: ctx.league,
    moodToday: ctx.mood ?? null,
    habitsToday: ctx.habitsToday,
    rules: ctx.rules,
    goal: ctx.goal ?? null,
  };
  return `${COACH_RULES}\n\nYour name is ${ctx.pandaName}. Your path is ${ctx.path ?? 'not chosen yet'}: speak in a voice that is ${voice}.\n\nAbout them today (JSON): ${JSON.stringify(about)}`;
}

/** Callable: one reply from the panda coach. */
export const aiCoach = onCall({ secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 60, memory: '256MiB', cors: true }, async (request) => {
  const uid = requireUid(request.auth?.uid);
  const parsed = CoachRequestSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Malformed message.');
  const { messages, context } = parsed.data;

  const { remaining, refund } = await reserveAi(uid, 'coach');
  try {
    const response = await client().messages.create({
      model: CLOUD_MODEL,
      max_tokens: 1000,
      system: coachSystem(context),
      messages: messages.map((m) => ({ role: m.role, content: m.text })),
    });
    const reply = textOf(response).trim();
    logger.info('coach reply', { uid, usage: response.usage });
    return { reply, remaining };
  } catch (e) {
    await refund();
    throw toHttpsError(e, 'coach');
  }
});

const CARDS_SYSTEM = `You turn a person's notes into spaced-repetition flashcards for their review app. Make between 3 and 20 cards covering the most important ideas, facts and practical rules in the notes. "front" is a short question or cue; "back" is the answer, self-contained, in the same language as the notes. Prefer cards that help the person act differently, such as "When X happens, what will I do?". Never invent anything that is not in the notes. If the notes are unreadable or empty, return an empty "cards" array. "deckTitle" is 2 to 6 words.`;

/** Callable: review cards from a photo of notes, a PDF or pasted text. */
export const aiCardsFromNotes = onCall({ secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, memory: '512MiB', cors: true }, async (request) => {
  const uid = requireUid(request.auth?.uid);
  const parsed = CardsRequestSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'That file is too large or not supported. Use a photo, a PDF of up to 5 pages, or text.');
  const { source, title } = parsed.data;
  if (source.kind === 'pdf') {
    const pages = countPdfPages(source.data);
    if (pages === 0) throw new HttpsError('invalid-argument', 'That does not look like a PDF.');
    if (pages > MAX_PDF_PAGES) throw new HttpsError('invalid-argument', `That PDF has ${pages} pages. Upload up to ${MAX_PDF_PAGES} pages at a time.`);
  }

  const content: Anthropic.ContentBlockParam[] = [];
  if (source.kind === 'image') content.push({ type: 'image', source: { type: 'base64', media_type: source.mediaType, data: source.data } });
  if (source.kind === 'pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: source.data } });
  content.push({ type: 'text', text: source.kind === 'text' ? `My notes:\n\n${source.text}` : 'Make cards from these notes.' });

  const { remaining, refund } = await reserveAi(uid, 'cards');
  try {
    const response = await client().messages.create({
      model: CLOUD_MODEL,
      max_tokens: 4000,
      output_config: { format: { type: 'json_schema', schema: CARDS_JSON_SCHEMA } },
      system: CARDS_SYSTEM,
      messages: [{ role: 'user', content }],
    });
    const out = CardsOutputSchema.safeParse(JSON.parse(textOf(response)));
    if (!out.success) throw new HttpsError('internal', 'Unexpected format. Please try again.');
    const result = toCards(out.data, title);
    if (result.cards.length === 0) throw new HttpsError('failed-precondition', 'No readable notes were found. Try a clearer photo.');
    logger.info('cards made', { uid, kind: source.kind, cards: result.cards.length, usage: response.usage });
    return { ...result, remaining };
  } catch (e) {
    await refund();
    throw toHttpsError(e, 'cards');
  }
});

const LESSON_SYSTEM = `You turn a spoken, unedited transcript about a mistake the person made into a structured lesson for their personal-growth app. Write in the first person, keep their own words where you can, and fix grammar and filler words. Be kind and specific, never shaming. If something is missing from the transcript, write the most likely helpful version gently rather than leaving it empty.`;

const TIDY_SYSTEM = `You clean up a spoken, unedited transcript: add punctuation and paragraphs, remove filler words and false starts, and fix grammar. Keep the person's meaning, words and first-person voice. Do not add anything new.`;

/** Callable: structure a voice dictation into a lesson, or tidy it into clean text. */
export const aiStructureDictation = onCall({ secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 60, memory: '256MiB', cors: true }, async (request) => {
  const uid = requireUid(request.auth?.uid);
  const parsed = DictationRequestSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'That recording was too short or too long.');
  const { transcript, kind } = parsed.data;

  const { remaining, refund } = await reserveAi(uid, 'dictation');
  try {
    const response = await client().messages.create({
      model: CLOUD_MODEL,
      max_tokens: 1500,
      output_config: { format: { type: 'json_schema', schema: kind === 'lesson' ? LESSON_JSON_SCHEMA : TIDY_JSON_SCHEMA } },
      system: kind === 'lesson' ? LESSON_SYSTEM : TIDY_SYSTEM,
      messages: [{ role: 'user', content: `Transcript:\n\n${transcript}` }],
    });
    const json = JSON.parse(textOf(response));
    logger.info('dictation structured', { uid, kind, usage: response.usage });
    if (kind === 'lesson') {
      const out = LessonOutputSchema.safeParse(json);
      if (!out.success) throw new HttpsError('internal', 'Unexpected format. Please try again.');
      return { lesson: toLesson(out.data), remaining };
    }
    const out = TidyOutputSchema.safeParse(json);
    if (!out.success) throw new HttpsError('internal', 'Unexpected format. Please try again.');
    return { text: out.data.text.trim().slice(0, 6000), remaining };
  } catch (e) {
    await refund();
    throw toHttpsError(e, 'dictation');
  }
});
