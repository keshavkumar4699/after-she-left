import { z } from 'zod';

/**
 * Inputs and outputs of the Premium AI functions. Everything the app sends is validated and
 * capped here, so a modified client can't send huge or odd payloads (cost and abuse control).
 */

export const PATHS = ['warrior', 'mage', 'monk', 'ranger'] as const;
export const LEAGUES = ['iron', 'silver', 'gold', 'platinum', 'diamond'] as const;
export const EMOTIONS = ['lonely', 'angry', 'anxious', 'sad', 'bored', 'tired', 'ashamed', 'jealous', 'stressed', 'hopeless'] as const;
export const CATEGORIES = ['relationships', 'money', 'health', 'work', 'habits', 'communication', 'self', 'other'] as const;

/* ---------------------------------------------------------------------------------------------
 * Coach
 * -------------------------------------------------------------------------------------------*/

export const CoachRequestSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(12)
    .refine((m) => m[m.length - 1].role === 'user', 'The last message must be from the user'),
  context: z.object({
    pandaName: z.string().trim().min(1).max(20),
    path: z.enum(PATHS).nullable(),
    league: z.enum(LEAGUES),
    mood: z.string().max(20).nullable().optional(),
    habitsToday: z.array(z.string().max(60)).max(6),
    rules: z.array(z.string().max(240)).max(3),
    goal: z.string().max(220).nullable().optional(),
  }),
});
export type CoachRequest = z.infer<typeof CoachRequestSchema>;

/* ---------------------------------------------------------------------------------------------
 * Notes → cards
 * -------------------------------------------------------------------------------------------*/

/** Base64 length for ~3.75 MB of image data (Claude's per-image limit is 5 MB). */
export const MAX_IMAGE_B64 = 5_000_000;
/** Base64 length for ~3.75 MB of PDF; the callable request itself must stay under 10 MB. */
export const MAX_PDF_B64 = 5_000_000;
export const MAX_PDF_PAGES = 5;
export const MAX_NOTE_CHARS = 20_000;

export const CardsRequestSchema = z.object({
  source: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('text'), text: z.string().trim().min(40).max(MAX_NOTE_CHARS) }),
    z.object({
      kind: z.literal('image'),
      mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      data: z.string().min(100).max(MAX_IMAGE_B64),
    }),
    z.object({ kind: z.literal('pdf'), data: z.string().min(100).max(MAX_PDF_B64) }),
  ]),
  title: z.string().max(60).optional(),
});
export type CardsRequest = z.infer<typeof CardsRequestSchema>;

export const CardsOutputSchema = z.object({
  deckTitle: z.string(),
  cards: z.array(z.object({ front: z.string(), back: z.string() })),
});

export const CARDS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['deckTitle', 'cards'],
  properties: {
    deckTitle: { type: 'string', description: '2 to 6 words' },
    cards: {
      type: 'array',
      description: '3 to 20 cards; empty if the notes are unreadable or empty',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['front', 'back'],
        properties: {
          front: { type: 'string', description: 'A short question or cue, max 120 characters' },
          back: { type: 'string', description: 'The answer, self-contained, max 280 characters' },
        },
      },
    },
  },
} as const;

export function toCards(out: z.infer<typeof CardsOutputSchema>, fallbackTitle = 'My notes') {
  const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);
  const seen = new Set<string>();
  const cards = out.cards
    .map((c) => ({ front: clean(c.front, 160), back: clean(c.back, 360) }))
    .filter((c) => c.front && c.back && !seen.has(c.front.toLowerCase()) && seen.add(c.front.toLowerCase()))
    .slice(0, 20);
  return { deckTitle: clean(out.deckTitle, 60) || fallbackTitle, cards };
}

/**
 * Pages in a PDF, counted from its page objects (`/Type /Page`, not `/Pages`). Rough but safe:
 * it can only over-count when a page object is duplicated, which rejects rather than overspends.
 */
export function countPdfPages(base64: string): number {
  const text = Buffer.from(base64, 'base64').toString('latin1');
  if (!text.startsWith('%PDF')) return 0;
  return (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length;
}

/* ---------------------------------------------------------------------------------------------
 * Dictation → lesson
 * -------------------------------------------------------------------------------------------*/

export const DictationRequestSchema = z.object({
  transcript: z.string().trim().min(10).max(6000),
  kind: z.enum(['lesson', 'tidy']),
});
export type DictationRequest = z.infer<typeof DictationRequestSchema>;

export const LessonOutputSchema = z.object({
  title: z.string(),
  whatHappened: z.string(),
  why: z.string(),
  ifCue: z.string(),
  thenAction: z.string(),
  dont: z.string(),
  category: z.enum(CATEGORIES),
  emotions: z.array(z.string()),
});

export const LESSON_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'whatHappened', 'why', 'ifCue', 'thenAction', 'dont', 'category', 'emotions'],
  properties: {
    title: { type: 'string', description: 'Max 60 characters, e.g. "Texted her at 2 AM"' },
    whatHappened: { type: 'string', description: '1 to 3 sentences, first person' },
    why: { type: 'string', description: 'The trigger or feeling behind it, 1 to 2 sentences' },
    ifCue: { type: 'string', description: 'The situation, lowercase start, e.g. "I feel lonely late at night"' },
    thenAction: { type: 'string', description: 'What they will do instead, verb first, e.g. "call my brother"' },
    dont: { type: 'string', description: 'One short line starting with "Don\'t" or "No"' },
    category: { type: 'string', enum: [...CATEGORIES] },
    emotions: { type: 'array', items: { type: 'string', enum: [...EMOTIONS] }, description: '0 to 4 emotions' },
  },
} as const;

export const TidyOutputSchema = z.object({ text: z.string() });
export const TIDY_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['text'],
  properties: { text: { type: 'string', description: 'The cleaned-up text' } },
} as const;

export function toLesson(out: z.infer<typeof LessonOutputSchema>) {
  const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '').slice(0, max);
  // Lowercase the first letter to fit "If …, then …", but keep the pronoun "I" (I, I'm, I've…).
  const lower = (s: string) => (!s || /^I(\b|['’])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  return {
    title: clean(out.title, 80),
    story: out.whatHappened.trim().slice(0, 1200),
    why: out.why.trim().slice(0, 600),
    ifCue: lower(clean(out.ifCue, 200).replace(/^if\s+/i, '')),
    thenAction: lower(clean(out.thenAction, 200).replace(/^then\s+/i, '')),
    dont: clean(out.dont, 140),
    category: out.category,
    emotions: out.emotions.filter((e): e is (typeof EMOTIONS)[number] => (EMOTIONS as readonly string[]).includes(e)).slice(0, 4),
  };
}
