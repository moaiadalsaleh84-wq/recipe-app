# Brio build guide (read this first)

The owner wants the app to look like the pictures in `screens/`. Build it in the steps below,
**one step per session or per go-ahead**. Don't do several steps at once.

## What's in this folder

| Path | What it is |
|---|---|
| `DESIGN.md` | The new design system. Step 0 copies it over the repo's DESIGN.md. |
| `screens/onboarding/` | 24 onboarding screens, in order. `00-map-with-reasons.jpg` explains why each screen exists. |
| `screens/app/` | 27 app screens (01–04 are an older onboarding draft: ignore them, use `screens/onboarding/`). |
| `source/` | The HTML/CSS mockups behind every picture. Open `source/x.html` and find the screen by its id to get exact sizes, colors, text and SVG icons. `base.css` = tokens and parts, `kit.js` = icons, status bar, tab bar, **stamp generator**, `onb.css`/`onb.js` = onboarding parts and spotlight. |
| `source/img/` | Food photos used in the mockups. Mock content only. |

Where each screen is in `source/`:

- Onboarding 01–12: `o1.html` (ids `o-hello` … `o-name`)
- Onboarding 13–24: `o2.html` (ids `o-short`, `o-s1`–`o-s5`, `o-test`, `o-first`, `o-deal`, `o-deal2`, `o-week`, `o-pay`)
- App: `a.html` today, done, wall · `b.html` share, read, recipes, recipe · `c.html` cook, list, lock, home, poster ·
  `e.html` save, card, search, yours · `f.html` plan, week, fridge · `g.html` serve, together, hands, kitchen

The mockups are 390 × 844 points (iPhone). Use the numbers as points.

## Rules for every step

1. Follow the repo's CLAUDE.md and AGENTS.md (Expo SDK 58 rules, `npx expo install`, read the Expo docs, no editing `ios/` or `android/`).
2. Build only that step. If something outside the step looks wrong, write it down and ask. Don't fix it.
3. Match the pictures closely: spacing, sizes, colors, text. Check against `source/` for exact values.
4. Mock data is fine where a feature isn't real yet, but keep it in `src/data/` and say clearly in the summary what's mock.
5. Never fake something to the user (see the honesty rules in DESIGN.md).
6. At the end of the step: run `npx tsc --noEmit` and `npx expo lint`, run the app on web, take screenshots
   of every screen you touched, and put them next to the matching picture from `screens/`.
7. Then **stop** and write a short summary: what you built, what's mock, what differs from the picture
   and why, and what the next step is. Commit with a clear message. Don't push until the owner says so.

## The steps

**Step 0: Read and plan (no app code)**
Read this file, DESIGN.md, the repo's CLAUDE.md/AGENTS.md, and look at the pictures. Copy `DESIGN.md` from this
folder over the repo's DESIGN.md (the owner approved this). Look through the current app (`src/app`,
`src/components`, `src/theme`) and write a short plan: what can be reused, what gets replaced, what gets removed
(mascot, cats, Fredoka). Ask any questions now.

**Step 1: Foundations**
Fonts (Bricolage Grotesque), color tokens in `src/theme`, and the base parts: Button (black, outline, butter),
Plate, Chip, option row, status-bar-safe screen wrapper. Add a dev page that shows all parts. No real screens yet.

**Step 2: Stamp**
A `Stamp` component that looks like `stamp()` in `source/kit.js` (date, solid, star, fav; rough ink, pressure fade).
Use react-native-skia. Show all kinds on the dev page. A short "press" animation when it appears.

**Step 3: Navigation shell**
The floating glass tab bar with Today, Recipes, List, Wall + the black "+" button. Point the old tabs to the new ones.
Each tab can be a placeholder for now. Remove the mascot from navigation.

**Step 4: Onboarding part 1 (screens 01–12)**
Hello, the questions, the insight screen, name. Store every answer locally (AsyncStorage). No login.
Chapter progress bar at the top as in the pictures. Notification permission is only asked on 11, after the user taps the button.

**Step 5: Onboarding part 2: shortcut practice (13–20)**
The practice screens are a pretend share sheet inside Brio, with the spotlight, touch point and yellow label
(`onb.js` shows how they are placed). Tapping the highlighted thing moves to the next step.
Screen 19 waits for a real shared recipe. If the share extension doesn't exist yet, show "I'll do it later"
and say so in the summary. **Don't fake a received recipe.**

**Step 6: Onboarding part 3: deal, first week, paywall (21–24)**
Hold-to-stamp with a progress ring and haptics, the stamped ticket, the first week built from the answers,
and the paywall connected to the existing RevenueCat setup (`react-native-purchases`). Show real prices from the store.
"Not now" always works.

**Step 7: Today** (`screens/app/11-today.jpg`)
**Step 8: Recipes list and recipe page** (12, 14, and 15 "your version")
**Step 9: Cook mode** (21; keep the screen awake, big step text, timer)
**Step 10: Done + stamp + Wall** (24, 25, 26 poster)
**Step 11: Shopping list** (19)
**Step 12: Saving: share sheet result, reading a recipe, card scan, search** (05, 06, 07, 08, 13)

Later, only when the owner asks: plan/week (16, 17), fridge photo (18), Serve at (20), hands-free (22),
cook together (23), shared kitchen (27), lock screen and home-screen widget (09, 10).

## Real share extension (when the owner wants it)

Saving from TikTok/Instagram without leaving them needs an iOS share extension. That's native code: in Expo it
needs a config plugin and a development build (EAS). It's its own step. Read the Expo docs first, and plan it
before building.

## The owner's decisions (19 Dec 2026)

These come before anything above or in the pictures that says otherwise.

- Remove XP, levels, badges, the daily streak and the weekly challenge. Keep only stamps and "weeks in a row".
  Keep the history of what was cooked and when: the Wall needs it.
- Remove Discover and the publishing tools from the app (Git history keeps the code).
- Settings lives on the Wall tab: a small round button top right with the user's first initial. Today stays clean.
- 10 free saves.
- The paywall lists only features that really work. Add the others when they're built.
- Hide "Restore my recipes" until backup exists.
- Build the share practice screens in step 5, but keep them switched off until the real share extension works.
- Always light.
