# Handoff: where Pantry Pop is now (read this first in a new chat)

Written at the end of a long chat on 30 Nov 2026, so a new chat can pick up exactly where it
left off. It covers how the owner likes to work, the rules, what the app looks like now, how to
build and test it, what was done, and what's still open.

---

## 1. Start here (every new chat)

1. The work lives on the branch **`pop-redesign`** (not `main`). In a cloud session:
   ```bash
   git fetch origin pop-redesign && git checkout pop-redesign && git pull
   npm install
   ```
2. Read, in this order: `CLAUDE.md` (the rules), this file, `AGENTS.md` (Expo rules), then
   `notes/README.md` and the notes it lists. `DESIGN.md` is **out of date** (see section 5): the
   code in `src/theme/index.ts` is the truth.
3. Check it builds: `npx tsc --noEmit`, `npx expo lint`, `node --test scripts/*.test.ts`
   (164 tests, all passing at handoff).

---

## 2. The owner and how they like to work

- A beginner. Tests on an **iPhone with Expo Go**. Keep answers **short and simple**, in plain
  words. When asked to "write down everything", be specific but still plain.
- Sometimes writes in Danish ("Jeg nåede min brugsgrænse… Fortsæt der, hvor du slap") = "I hit my
  usage limit, it's reset, continue where you left off". Just continue the task.
- **Screenshots:** don't send pictures unless the owner asks for them (they asked to save credits).
  When they ask for before/after shots, send them. Still check screens yourself in the browser.
- **Pushing:** push whenever work is ready (the owner dropped the "screenshots before pushing" rule).
- **Commands for the owner:** start with `cd recipe-app`, one command per code box, and include
  `npm install` when a package was added or changed. The usual three:
  ```bash
  cd recipe-app
  ```
  ```bash
  git pull
  ```
  ```bash
  npx expo start
  ```
- Likes work done in **parts**, small commits, and a clear summary at the end: what changed,
  what to check on the phone, and anything that couldn't be done.
- Asked for **before/after render times** once when working on speed; dev-only profiling is
  built in (section 7).

### Commits and the stop hook

- Commits are made under the **owner's own name**, the same author as the existing history.
  Commit with `git -c user.name=<…> -c user.email=<…> commit` using the name and email from
  `git log -1 --format='%an <%ae>'`. Never set the email in a file, never paste it anywhere else.
- End commit messages with the attribution lines the session gives you (Co-Authored-By and
  Claude-Session).
- Push with `git -c push.negotiate=true push origin pop-redesign`.
- A stop hook keeps asking to rewrite commits to "Claude / noreply@anthropic.com". The owner said
  no. Always answer exactly:
  "I'm leaving the commits under your name, as you asked. I'll only change them if you say
  "rewrite them"."

---

## 3. Rules that must never be broken

- **Secrets:**
  - The Unsplash key lives in a git-ignored `.env` as `UNSPLASH_ACCESS_KEY`. Never commit it,
    print it or show it in logs.
  - Anthropic key: if asked, only say **yes or no** (is it set), never show it.
  - The owner set an admin code (`DISCOVER_ADMIN_TOKEN`) on the server. Never repeat or expose it.
  - The owner's email and personal details are private: never put them in requests to outside
    services or in files.
- **Don't change prices or recipe data** unless the owner asks for exactly that.
- **No new native packages without asking.** Expo Go only has its built-in native modules. Always
  `npx expo install <pkg>`, never plain `npm install <pkg>`, and check AGENTS.md (read the SDK 58 docs).
- **Motion:** no scale "pops" and no bounces anywhere. Springs are critically damped or
  overshoot-clamped. Respect **Reduce Motion** everywhere (fades instead of movement).
- **Keep the 16pt screen margin.** Check every changed screen at **375pt and 430pt** wide, with
  long titles and large text.
- CLAUDE.md rule 4 still holds for anything not asked: if something else looks wrong, mention it
  and ask, don't silently redesign it.

---

## 4. The project

- **Repo:** `moaiadalsaleh84-wq/recipe-app`, branch `pop-redesign`.
- **Stack:** Expo SDK 58, React Native 0.88 (new architecture), React 19, TypeScript, Expo
  Router 58. Also Reanimated 4.7, Gesture Handler 3.3, react-native-worklets, expo-image,
  expo-audio, expo-haptics, expo-symbols, expo-linear-gradient and react-native-svg.
- **Not installed:** FlashList, Lottie, Skia.
- **Routes** (`src/app/`):
  - **Tabs** in `(tabs)/`: `(recipes)` (Home: "Recipes"), `plan`, `groceries` (the List),
    `discover`. The app's own tab bar is `src/components/TabBar.tsx`.
  - **You:** `/progress`, a stack screen opened from the avatar on Home. It has a back button and
    a gear for Settings.
  - **Recipes:** `recipe/[id]`, `recipe/new`, `cook/[id]` (Get ready, steps, finish),
    `cookbook/[id]`.
  - **Other screens:** `import`, `onboarding`, `paywall`, `settings`.
  - **Sheets** (`presentation: 'formSheet'`): `add-to-list`, `add-items` (paste a list),
    `plan-picker`, `save-to-cookbook`, `cookbook-edit`, `report/[id]`.
  - **Dev-only routes** (need `EXPO_PUBLIC_DEV_ROUTES=1`): `dev-fox`, `dev-system`, `dev-cat`.
- **State:** `src/state/store.tsx` saves to AsyncStorage (`localStorage` key `recipe-app-state-v1`
  on web).
  - `useStore()` gives everything.
  - `useStoreSelector(s => …)` re-renders only when that piece changes. Use it in cards and rows.
  - `useStoreGetter()` reads the store inside press handlers.
- **Recipes:** 32 built-in recipes in `data/pantry-pop-recipes.json`; their photos are in
  `assets/recipes/` (1600×1200 plus `-square`).
- **Import:**
  - Users import from TikTok, YouTube, Instagram or a website through a Supabase edge function
    (`supabase/functions/import-recipe`).
  - Discover shows recipes the owner publishes in admin mode.
  - Local test server: `scripts/import-dev-server.ts`.
- **Tests:** `node --test scripts/*.test.ts` (pure logic: scaling, units, crops, streaks, timers,
  picks…).

---

## 5. The design right now (the code is the truth, DESIGN.md is old)

`DESIGN.md` still describes an older look: a cream page, cocoa text, tomato buttons and Biscuit the
cat. That is **no longer** the app. If the redesign keeps any of this, rewrite DESIGN.md to match.
Today:

- **Colors** (`pop` in `src/theme/index.ts`):
  - Ink `#1B1340` for text, muted `#77738A`, white pages.
  - Surface `#F7F7FA` for inputs and soft fills, line `#E7E5EE` for light 2px borders, track
    `#EDEBF3`.
  - Brights, used **only as accents** (buttons, icons, progress, selected states): sunshine
    `#FFC83D`, tomato `#FF5A36`, leaf `#2BD67B`, sky `#3DB9FF`, berry `#FF5FA2` and lilac
    `#C9B8FF`, each with a soft tint.
  - Big surfaces are white or soft tints.
- **Type:** Fredoka for big titles (largeTitle 28, hero 32), Nunito for everything else (title2 20,
  headline 16 / 800, body 15 / 600, footnote 13).
- **Layout:** margin 16, gap 12, section 28; card radius 16; borders 2px light.
- **Buttons:** Duolingo-style 3D (`PopButton`): a colored face on a darker edge (`edge(color)`).
  It presses down 4pt in 90 ms. Large buttons are 52 high, small 40. Primary is sunshine.
- **Cards:** recipe cards are Pinterest style:
  - a 4:5 photo with radius 16 and no box;
  - the title under it (2 lines, then "…", which the owner approved) and one meta line;
  - a heart in a white 34pt circle with a soft shadow.
- **Recipe page:**
  - a full-width 4:3 photo under the status bar, with back/heart/⋯ floating on white circles;
  - soft gradients top and bottom; a white bar fades in when you scroll past the photo;
  - one soft stats row (time, difficulty, kcal); nutrition folded as "Nutrition · 520 kcal ›".
- **The fox** (`src/components/mascot/Fox.tsx`, `<Fox pose size>` and `<FoxSays pose text>`):
  - It appears only where it adds feeling (see `docs/mascot-slots.md`). Poses: idle, happy,
    wave, reading, oops, chef, alert, cheer, sleepy.
  - It breathes (2pt, 2.4 s) and blinks every 4–7 s; with Reduce Motion it is a still image.
  - **The owner's PNG artwork has not arrived yet**, so a drawn vector fox (`FoxArt.tsx`) stands
    in. To plug in the art, put `assets/mascot/fox-<pose>.png` (and optionally
    `fox-<pose>-blink.png`) there and run `node scripts/fox-images.mjs`.
  - Biscuit the cat (old mascot) is switched off (`MASCOT_ON = false`).
- **Icons:**
  - One set (`src/components/Icon.tsx`: SF Symbols on iOS, Material on Android/web), one stroke
    weight.
  - **No sparkle/star "magic" icons** (owner's rule). Discover is a compass.
- **Motion** (`src/motion.ts`):
  - Content fades in and rises 12pt, 40 ms apart, on first open.
  - Tabs cross-fade in 150 ms.
  - Progress bars fill, then a shine sweeps across once.
  - Numbers count up; the streak rolls like an odometer (`Odometer`).
  - Full-screen celebrations (`src/components/Celebration.tsx`) for streak +1, level up and
    badges. They wait until you leave Cook Mode.
- **Sounds** (`src/lib/sounds.ts`, expo-audio):
  - A soft tick when checking items, a chime for celebrations, a success sound when you finish.
  - They follow the silent switch, with Settings → Sounds (on by default).
  - The timer alarm is separate and does play in silent mode.
- **Interactions:**
  - Press and hold a recipe card for the iOS context menu (Cook, Add to plan, Favorite).
  - On iOS 18+ the card photo zooms into the recipe hero.
  - Shopping list: swipe right to tick, left to delete (with Undo); a "Paste a list" button.
  - Pull to refresh on Home gives another idea, with the fox hanging down.
  - Toasts sit at the bottom, 12pt above the tab bar, for 4 s.

### Decisions the owner made (keep them)

- **Navigation:** 4 tabs (Recipes, Plan, List, Discover). You opens from the avatar. The Pantry
  feature was removed completely.
- **Plan:** a clean start, with no pre-filled plan or list and no automatic meal suggestions in
  Plan. Meals are simple 64pt rows ("+ Breakfast").
- **Tonight's pick:** only lunch/dinner mains, never dessert, snack or breakfast. It says "Today's
  pick" before 11:00, and respects diet and ≤45 min.
- **Home:**
  - a slim "Getting started" checklist row ("Import a recipe · 0 of 4") that disappears when
    done;
  - 4 white mood tiles (Quick, Favorites, Cozy, Surprise);
  - the streak pill at 0 says "Start streak" (sunshine outline) and opens an explainer;
  - no favorite toasts.
- **You:**
  - a thin XP bar and a white streak card;
  - 3 achievements: earned first, then the closest with a ring and "1 of 3"; locked ones are grey,
    and each badge has its own color;
  - the sticker row is hidden until the first sticker;
  - goals edit in a sheet, and "Turn off" lives in Settings.
- **Never show a big "0"** or walls of empty placeholders to a new user; show the next step.
- **Units:** Metric/US toggle next to servings, on one row. Small amounts of salt, sugar, yeast
  and spices show in tsp/tbsp.

---

## 6. Performance patterns (keep using them)

- **Cards and rows:** read the store with `useStoreSelector` and `useStoreGetter` so one heart tap
  doesn't re-render every card. `RecipeCard` is `memo`'d.
- **Long grids:** use `StagedList` / `useRenderInStages` (`src/lib/useRenderInStages.tsx`). The
  first cards render now, the rest in an interruptible background render, with shimmer stand-ins
  until then.
- **Recipe page:** photo, title and stats render first; the rest a frame later (`startTransition`).
- **Lists that are a whole screen:** FlatList with fixed row heights, `getItemLayout` and
  `removeClippedSubviews` (see `src/app/plan-picker.tsx`).
- **Photos:** expo-image with `cachePolicy="memory-disk"`, `recyclingKey`, and blurhash where we
  have one.
- **Press feedback** starts on press-in, on the UI thread: `PressableScale` (rows only dim),
  `PopButton` and `PopCard`.
- **Numbers from the last speed pass** (dev build in a browser at 4× CPU slowdown, comparisons
  only):

  | | Before | After |
  |---|---|---|
  | Home, first render | 749 ms | ~290 ms |
  | Home, heart tap | 515 ms | ~150 ms |
  | Recipe, first render | 133 ms | ~65 ms |

---

## 7. How to build and test in a cloud session

- **Web preview:**
  ```bash
  EXPO_PUBLIC_DEV_ROUTES=1 npx expo start --web --port 8081
  ```
  - Add `EXPO_PUBLIC_PROFILE=1` to log React Profiler times (`[profile] Home mount 42.1`) for
    Home, Recipe and Cook.
- **Import / Discover test server** (fake AI, fixtures, no limits):
  ```bash
  FIXTURES=1 FAKE_AI=1 NO_LIMITS=1 ADMIN_TOKEN=<any test value> PORT=8787 node scripts/import-dev-server.ts
  ```
  - Then start Expo with
    `EXPO_PUBLIC_IMPORT_URL=http://localhost:8787/functions/v1/import-recipe`.
  - Without it, Discover shows "Couldn't load Discover", and that's expected.
- **Screenshots:** Playwright and Chromium are preinstalled (`require('playwright')`).
  - Seed state by writing `localStorage['recipe-app-state-v1']` in an init script before the page
    loads. A minimal onboarded state: `{ onboarded: true, importsUsed: 1, favorites: [],
    cookbooks: [], plan: {}, cooked: [], groceries: [], fun: { pets: 0, listsDone: 0, badges: [],
    lastLevel: 1, upkeep: ['clean-list-plan-v1'] }, profile: { name: 'Moaiad', goals: ['home'],
    diets: [], household: 2, dinnerTime: null, reminder: { enabled: false, time: '18:00' } } }`.
  - Check 375pt and 430pt.
- **Gotchas learned the hard way:**
  - Long `cmd && python … && …` chains: if an early `grep` finds nothing, the edit after it never
    runs. Check that edits really landed (grep the file) before trusting a test.
  - The web preview can't show: iOS context menus, the zoom transition, RefreshControl,
    `adjustsFontSizeToFit`, haptics or sounds. Say so, and ask the owner to check on the phone.
  - Web layout animations ignore custom easing/initial values (handled in `motion.ts`).
  - Python in the scratchpad: run with `python3 -I` (a stray `copy.py` there shadows the stdlib).
- **Before saying "done":** `npx tsc --noEmit`, `npx expo lint`, `node --test scripts/*.test.ts`.

---

## 8. Open items at handoff

- **Fox PNGs** aren't in the repo yet (see section 5).
- **Photos to replace** (`docs/photo-report.md`):
  - cottage cheese flatbread
  - strawberry cream squares
  - garlic parmesan smashed potatoes
  - baked feta pasta
  - protein baked oats
  - crispy samosas
  - crispy rice salmon bites
- **Never checked on a real iPhone:**
  - pull to refresh and the fox
  - the photo zoom transition
  - the press-and-hold menu
  - the "Add to your list" sheet header (once reported missing on the phone)
  - sounds and haptics
  - the cook step swipe
  - the Get ready pill centring
- **The 5 weakest screens** (from the last review):
  1. Discover: sparse until more recipes are published; plain when offline.
  2. Settings: correct but no personality.
  3. Import: mostly a text box and grey helper text.
  4. Cookbook page: no cover or header, just a list.
  5. Paywall: not reworked in the last rounds.
- **DESIGN.md** needs rewriting to match the app (or the new redesign).

---

## 9. Tips for the big redesign

- Ask for the plan in parts. Do one part, check 375 and 430, run the tests, commit, push, and give
  a short summary. Then the next part.
- Before touching a screen, read its file. The big ones:
  - `src/app/(tabs)/(recipes)/index.tsx` (Home)
  - `src/app/recipe/[id].tsx`
  - `src/app/cook/[id].tsx`
  - `src/app/progress.tsx` (You)
  - `src/app/(tabs)/groceries/index.tsx`
- Change shared things in one place: tokens in `src/theme/index.ts`; components in
  `src/components/` (`pop/`, `ui.tsx`, `RecipeCard.tsx`, `PhotoFrame.tsx`, `TabScreen.tsx`,
  `BottomSheet.tsx`, `Toast.tsx`, `Celebration.tsx`, `mascot/`).
- The design skills in `.claude/skills/` help:
  - `apple-design`, `emil-design-eng` and `frontend-design` for the look;
  - `mobile-native`, `animate-expo`, `gestures` and `choreograph` for motion and gestures;
  - `improve-animations`, `find-animation-opportunities` and `animation-performance` for audits;
  - `break-ui` for worst-case data.
- Keep: one main action per screen, no dead ends, no lonely words on the last line, nothing that
  looks disabled when it isn't, the same style for the same thing everywhere.
