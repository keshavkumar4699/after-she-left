# Premium audit: what makes After She Left enterprise-level

An audit of every screen, service and the backend against the principles in *"The five design
genres behind every premium app"* (the captions provided), plus a code review for real bugs.
✅ = done in this change. 🔜 = recommended next.

## 1. Pick a genre and own it

After She Left is a **character** app (habits and wellness people return to daily, like Finch and
Duolingo), with an **atmosphere** moment for the morning prayer and **data** screens for progress.

| | Finding | Change |
|---|---|---|
| ✅ | No point of view: purple accents and gradients (the "AI default"), emoji everywhere, generic stat cards | **Bamboo Night** palette the app owns: jade = done/good, ember = wins, moonlight = the prayer, coral = warning. No purple anywhere |
| ✅ | No character | **Bao the panda** (renameable). It is the product, not a mascot: its power comes only from what you actually did, it reacts to your day (ready, happy, radiant, determined, kind after a slip), and it writes the prayer, coaches, makes cards and sends the reminders |
| ✅ | Nothing grows with the user | **Paths**: Warrior, Mage, Monk, Ranger. Each has its own voice (in the coach and the panda's lines), gear, aura and five abilities |
| ✅ | No sense of progress beyond rings | **Leagues**: Iron → Silver → Gold → Platinum → Diamond. The panda's armor changes metal, and so does the app: a riveted iron frame on Today, the power bar, the league emblem and the active tab are all in the current metal |
| ✅ | No signature moment | **League-up**: the panda forges its new armor, with the new ability and a "Share this moment" button. Calm everywhere else |
| 🔜 | One owned "material" across marketing | Use the armor metal and the panda in the Play listing, icon and feature graphic (the launcher icon is still the sunrise mark) |

## 2. The rules every premium app follows

| | Rule | Finding | Change |
|---|---|---|---|
| ✅ | One job per screen | Today had seven equal sections | Today leads with the panda and today's habits; rings, prayer, Goldilocks, lessons and the goal follow below |
| ✅ | One font family | Inter + Fraunces | **Nunito** only (rounded, friendly at every weight); prayers use its medium weight and italic |
| ✅ | One spacing scale | 154 values off the 4-point grid (6, 10, 14, 18…) in 38 files | Every gap, padding and margin is on the 4-point grid |
| ✅ | One system | Hard-coded colours (`#0B0E1A` text on buttons broke the light theme), hard-coded fonts, `$20` written in five places | All colours are tokens (`onPrimary`, `onAccent`), fonts come from the theme, prices from one `PRICES` constant |
| ✅ | Colour means something | Earlier weeks' chart bars were 1.3:1 against the card (invisible) | `primaryMuted` token: same ramp, ≥ 3:1 |
| ✅ | Motion settles like real objects | — | Springs for the panda, league-up and celebrations; a breathing idle; everything respects Reduce Motion |
| ✅ | Copy that sounds like a person | "Purchase failed", raw Firebase codes ("Firebase: Error (auth/…)"), "Your morning prayer is ready" | Errors say what happened and what to do ("You have not been charged"); auth errors never show codes; the panda speaks in reminders |
| ✅ | Design the moments AI skips | Plain completion sheet, generic empty states | Completing a habit: the panda celebrates with **+10 power** and how close the next armor is. A slip: the panda is kind, never shaming. Empty coach: the panda greets you with four starters |

## 3. Data screens: tell people what the number means

| | Finding | Change |
|---|---|---|
| ✅ | Insights showed four stat tiles and no meaning; two tiles were narrower (missing `flex: 1`) and labels were cut off | One **hero number** (promises kept, rolling count-up) plus a **plain-English coach line** ("A harder week: 7 of 16. Shrink tomorrow's habits to their two-minute versions…"). Tiles fixed |
| ✅ | No explanation of progress | League screen: hero power number, **where your power comes from** ("52% of your power comes from habits…"), every armor ahead, how to earn power |

## 4. Notifications are the most important screen

| | Finding | Change |
|---|---|---|
| ✅ | Same static text every morning ("Your morning prayer is ready") | Written for that day and sent by the panda: "Bao: good morning · Gym and Read are planned today. Your prayer is ready: one minute, then we go." Privacy mode never names habits |
| ✅ | Reminders fire forever, even when ignored | **Give-up backoff**: after 3 days away, only a gentle note every other morning; after 7, one honest goodbye ("These reminders don't seem to be helping, so I'll stop sending them for now…"), then silence until the app is opened. Lesson reminders the user set are never backed off |
| ✅ | A habit name was lowercased ("You missed read 10 pages yesterday") | Names kept as written |
| 🔜 | Widget-first wave | Android home-screen widget: the panda, today's ring and one "done" button (e.g. `react-native-android-widget`). The widget becomes the product; the app is the settings |
| 🔜 | Live progress | An ongoing notification during a check-in breathing exercise |

## 5. Premium, pricing and margin

| | Change |
|---|---|
| ✅ | **One plan, AI included**: $19.99/month or **$159.99/year** (save 33%, preselected). Free plan unchanged (ads + limits) |
| ✅ | **Paywall, character-first**: the panda in its current armor, benefits as what changes for you, yearly/monthly picker, the comparison folded away, restore and clear renewal terms |
| ✅ | **Shown first at launch from the 7th day of use** (distinct days the app was opened), at most once every 3 days, never to Premium users or before onboarding |
| ✅ | **Premium AI** on Claude Haiku 4.5 through Cloud Functions with server-side monthly quotas: panda **coach** (250 messages), **cards from notes** (photo, PDF up to 5 pages, or text; 30 uploads), **voice dictation** (on-device speech-to-text, then the AI fills the whole lesson; 150), plus the AI prayer (Gemini Nano on supported phones) |
| ✅ | **≥ 50% margin in the worst case** (every quota used, 20% VAT): about 57% monthly and 51% yearly of the price paid; about 66–67% for a typical user (details in BLUEPRINT §11) |
| 🔜 | Claude Haiku 5.5 ($0.10 / $0.50 per million tokens) would cut AI cost about 10× (a one-line change in `functions/src/ai/common.ts`; it needs a quick quality check first) |

## 6. Bugs fixed

1. **Billing:** signing out never logged out of RevenueCat, so the next account on the phone could inherit the previous subscription.
2. **Free trial abuse:** "Reset everything" started a brand-new 14-day trial. The trial now starts once per install.
3. **Data migration:** new keys inside `usage` were lost for existing installs (shallow merge); nested keys now get defaults.
4. **Review** got stuck on a blank screen if a lesson in the queue was deleted mid-session.
5. **Prayer screen:** "Write today's prayer" sent free users to the paywall.
6. **Light theme:** text on filled calendar days, rating pills and accent buttons used dark-theme colours.
7. **Insights:** uneven tiles and truncated labels; invisible earlier-week bars.
8. **Notifications:** lowercased habit names; never-ending daily reminders.
9. **Auth errors** could show raw SDK codes.
10. **Sample data** used the owner's real name; now a neutral "Alex".
11. **Screen backgrounds:** gradients behind the prayer, paywall and league-up screens were painted over by the screen colour.
12. **AI lessons:** the pronoun "I" would have been lowercased in if–then rules ("i feel lonely"), caught by a new test.

## 7. Recommended next (not in this change)

- 🔜 Android widget (see §4) and an app shortcut "Check in now".
- 🔜 New launcher icon and Play listing art with the panda in iron armor.
- 🔜 Sound design for the league-up moment (atmosphere genre: sound is part of the design).
- 🔜 Optional league **seasons** (weekly leaderboard among friends) if social features are wanted later.
- 🔜 Evaluate Haiku 5.5 for all AI features (cost) and measure coach quality on a small eval set.
- 🔜 Device QA: Gemini Nano, on-device speech recognition, camera and PDF picking need a development build on a real phone.
