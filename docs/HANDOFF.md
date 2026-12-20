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
   (240 tests, all passing).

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
- **Motion:** one system, `src/motion.ts` (springs, durations, curves, `usePress`) and
  `src/lib/haptics.ts` (the haptics map). Everything on the UI thread with Reanimated. Every
  tappable presses in (0.96–0.97, 90 ms) and springs back. Bounce only in happy, rare moments
  (celebrations, the fox, a check or tab icon popping); everyday UI settles without overshoot.
  Respect **Reduce Motion** everywhere (fades instead of movement, no confetti).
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
- **Not installed:** Lottie, Skia. FlashList 2 (pure JS, in Expo Go) is used for long lists.
- **Routes** (`src/app/`):
  - **Tabs** in `(tabs)/`: `(recipes)` (Home: "Recipes"), `plan`, `groceries` (the List),
    `discover`. The app's own tab bar is `src/components/TabBar.tsx`.
  - **You:** `/progress`, a stack screen opened from the avatar on Home. It has a back button and
    a gear for Settings.
  - **Recipes:** `recipe/[id]`, `recipe/new`, `cook/[id]` (Get ready, steps, finish),
    `cookbook/[id]`.
  - **Other screens:** `import`, `badges`, `onboarding`, `paywall`, `settings`.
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
  - Explore shows recipes the owner publishes in admin mode ("Trending this week").
  - Local test server: `scripts/import-dev-server.ts`.
- **Tests:** `node --test scripts/*.test.ts` (pure logic: scaling, units, crops, streaks, timers,
  picks…).

---

## 5. The design right now

**Brio, "Bold Pop" (Round 7, Part 2, the owner's choice "B").** The app is called **Brio** everywhere users see it (repo, folders, bundle
ID, scheme `pantrypop`, storage keys and file names keep the old name on purpose). The code in `src/theme/` is the truth; anything
below or in DESIGN.md about colours, fonts, boxes or button styles that says otherwise is older (the cream background, the serif
Newsreader and the uppercase label are gone).

- **Colours:** orange `#FF5A1F`, butter `#FFD23F`, basil `#1FA463`, black `#17161A`, white. No purple, no cream, no gradients. Each has a
  darker edge colour (`brandPressed`, `butterEdge`, `successEdge`). Category colours: Quick = butter, High protein = basil, Comfort =
  orange, Sweet = black.
- **Type:** Bricolage Grotesque ExtraBold for titles (`display`, file `assets/fonts/BricolageDisplay-ExtraBold.ttf`, licence
  `Bricolage-OFL.txt`), SF Pro for the rest. `caption` is sentence case now.
- **Chunky 3D:** `Button` has a darker edge behind the face and drops 2 pt when pressed (kinds: primary, butter, white, dark, secondary,
  plain). `Block` (`ui/Block.tsx`) is a solid colour block on a 6 pt darker edge (Tonight, the recipe hero, Dinner's served tiles).
  Food photos are always whole, with rounded corners, never cropped to a circle.
- **Cook mode is butter yellow** (`onButter` replaces `onNight`; `roles.night` is only for Discover's feed).
- **Tab icons:** Brio's own, chunky outline and filled when active, drawn as SVG in `assets/tabs/source/*.svg` and rendered to PNG
  (plus @2x/@3x and `-fill`). The tab bar is the native iOS one (NativeTabs, Liquid Glass), so the **bounce animation is not
  possible** without a custom JS tab bar (which would lose Liquid Glass). Not done; the owner decides.
- **Wordmark:** `Wordmark.tsx` ("bri" and a butter-ball "o") on the splash and the welcome screen.
- **App icon:** `assets/brand/brio-icon-1024.png` is prepared but **not switched on** (`app.json` still uses `assets/icon.png`; the
  owner must say yes). The native splash image is still the Expo placeholder.
- **Ingredient stickers:** `lib/ingredientIcons.ts` (name to icon, own words, then food kind, then aisle; tests
  `scripts/ingredientIcons.test.ts`) and `components/FoodIcon.tsx`, with the 62 PNGs in `assets/ingredient-icons/` (Microsoft Fluent
  Emoji, MIT, licence file beside them, credited in Settings, Photo credits). Shown on the recipe page, Gather, Cook mode chips and
  Groceries.
- **Highlights in steps:** `lib/stepMentions.ts` finds the ingredient words, `components/StepText.tsx` shows them with the sticker on a
  soft highlight; tap one for a bubble with the amount (recipe page Steps tab and Cook mode).
- **Social proof (real only):** the creator `@name` with the source icon, and "Saved N times" (`lib/socialProof.ts`) only when the
  Discover server gives a real count. Never invent numbers, ratings or reviews.

(The sections below are the older Round 6 design system; keep the structure, apply the Brio colours and fonts above.)

**The older premium look (17 Dec 2026).**

**The design system (Round 6, Part 2).** Everything comes from `src/theme/`; there is one name for each thing and no older ones.
See it all on one page: `/dev-system` (only with `EXPO_PUBLIC_DEV_ROUTES=1`).

- **Colour** (`roles`): bg `#FBF8F4`, surface white, ink, ink2, ink3, hairline, success, night (Discover's feed and Cook mode; `onNight` has the words, lines and surfaces for it). **Orange
  (`brand`) only for the ONE main action of a screen, the heart and the open tab.**
- **Type** (`typography`): display 34, title1 28, title2 22 in the serif Newsreader Regular; headline, body, callout, footnote and caption in SF
  Pro. Never smaller than 12. The uppercase `caption` is only for a label like "TONIGHT", one per screen. A few named extras
  (step, timer, count, figure, amount, input). Never a font size in a screen.
- **Space** 4, 8, 12, 16, 20, 24, 32, 40, 56. Page edge 20, between sections 40, title to content 12. **Corners** 10, 16, 24, 32, full.
- **Surfaces:** `box` = white with a hairline. No grey boxes. **Shadow** only for what floats (`floatShadow`).
- **One component for each job:** `Button` (primary, dark, secondary, plain; `danger` = red words; `size="small"` is 44 high, only inside a
  row or card), `IconButton` (44 circle; `onPhoto`, `plain`), `OptionRow`, `Chip`, `Segmented`, `SectionHeader`, `RecipeCard` (3:4), `EmptyState`
  (fox 88), `Toast`, all in `components/ui/`, and `BottomBar` + `useBottomBar()` (tells the page its height: pad the content with `bar.space`).
  Celebration screens on orange use `secondary`.
- Words and icons on photos use `photoText` and `photoIcon`. Numbers are equally wide digits.
- **Round 6, Part 3 (screens A to K):**
  - **Onboarding, five screens:** Welcome, name, what matters to you (several), who's eating + diet, tonight's pick (three checks tick,
    then the dish arrives; "Show me another" slides the pile, `ui/CardStack`). The fox's name is Pip until changed in Settings; the dinner reminder's
    time starts at 5 pm. Every goal counts in `rankPicks`.
  - **Home, one layout always:** avatar and streak, greeting + "Tonight", the Tonight card (`home/TonightCard`), Your recipes, This week
    (`home/ThisWeek`: the weekly challenge lives here, also its reward), and an import row while you have fewer than 3 recipes. After 7 pm
    with a streak to keep, the card offers quick dinners and a row under it takes leftovers. Cooked: the same card says so. See all is `app/your-recipes`.
  - **Discover:** filters on a glass bar; photo shade over the bottom half. Text burned into a cover never sits under the recipe's name: `liftForText`
    moves the photo up. The server finds where the text is once, when a recipe is published (`coverText` in the recipe, Gemini, import
    function version 19); covers published before 18 Dec 2026 are typed in by hand in `data/coverText.ts`.
  - **Recipe page:** 5:4 photo (stretches on pull, half speed on scroll), the page slides over it, three facts, sticky `Segmented wide`, "estimates" at the end of the list.
  - **Cook mode is dark.** "Gather" (chips turn green; it can be skipped), amounts and times in orange (`lib/highlight.ts`), a timer ring (`ui/Ring`; 132 on short
    phones or with two timers). A timer's end also rings as a phone notification, in Expo Go too (`lib/timerAlerts`).
  - **Dinner's served:** its height is worked out once (photo up to 45%, room for six lines), so nothing moves. The fox in his circle on the photo's
    edge, then confetti; lines one by one, 120 ms apart (XP, streak flame grows, badge flips, the week); "How was it?" chips.
  - **Plan:** seven day rows (photo 64 or a dashed "+ Add dinner"; tonight has an orange dot), no fox. "Plan my week" (`lib/planWeek`) fills five
    dinners, your own and the app's taking turns; the shuffle on a row swaps one; hold a row to change or remove it.
  - **Groceries:** aisles Produce, Meat & fish, Dairy & eggs, Bakery, Pantry, Spices, Frozen, Other. Ticked items go to "In the cart", folded at the bottom.
  - **Profile:** avatar, name, "Cooking since …"; meals, minutes and best streak count up (hidden before the first dinner); next badges in a ring;
    history is a 3-column photo grid.
  - **Settings:** grouped white cards (Kitchen, Notifications, Diet, About), 52pt rows; the fox's name opens `app/fox-name` (a small sheet).
  - **Import:** a sheet as tall as its content ("Add a recipe"). A copied link is one big tap; otherwise the box and a dark Paste. While it reads:
    the fox and three steps that tick; then the sheet goes down and the recipe page pushes in. Full screen only as a step of onboarding.
- **Tab bar:** grey labels, the open one orange; Import is a plain plus.
- **The joyful moments stay colorful:** the fox, badges, streak card, confetti, Dinner's served, streak, challenge and level screens.
- **Opening:** `components/Splash.tsx`, PANTRY POP spaced out on warm white (half a second). The phone's own splash picture before
  it (app.json: yellow, a placeholder) can only change with a real build.

Where things live:
- Shared pieces: `src/components/ui/` (above), `src/components/BottomBar.tsx`, `TabScreen.tsx`, `Menu.tsx`, and small ones in
  `src/components/night/` (MonoLabel, SpeechBubble, Bar, Segments, TextButton, CountUp, PopIn, Glow).
- The fox: `src/components/mascot/Fox.tsx` (`Mascot`, `MascotPerch`, `POSE_CUTS`, swap point
  `MascotArt`). Art in `assets/mascot/`, then `node scripts/fox-images.mjs`.
- Numbers: `useStats()` in `src/state/stats.ts`. Streak (cooked or leftovers), freezes, XP, level,
  the weekly challenge. Every screen reads these, so they always agree.
- Reminder wording: `src/lib/reminderTone.ts` (Gentle, Cheeky, Dramatic).

### Motion (Round 5, Part 1: few animations, each one perfect)
- **Round 6, Part 4 motion spec:** every value is a token in `src/theme/motion.ts` (`listEnter`, `selectMotion`,
  `heartMotion`, `checkMotion`, `swapMotion`, `toastMotion`, `longest` 400 ms). Nothing everyday runs longer than 400 ms;
  only celebrations (confetti, the bouncy cards, Dinner's served, the floating heart) may. Exceptions on purpose: the
  timer ring's 1 s tick (real time), Import's "working" pulse (a loop) and the feed's slow photo drift.
- **Lists arrive once:** fade in and rise 8 pt, 220 ms, 30 ms apart, the first 8 (`enter`, `TabScreen`, `Reveal`).
- **Numbers** (`components/RollingNumber.tsx`): `CountUp` rolls only for XP and the streak (Dinner's served,
  celebrations, the recap's streak and XP). Everything else changes at once: `SwapNumber` is plain text now, Profile's
  numbers are plain. At rest a number is plain text; a change while it still moves just shows.
- **Chips choose** with an ink pill springing in behind the word (320 ms) while the word turns white (150 ms); no pop.
- **Toasts** slide down 12 pt and fade in (180 ms, sonner's `animation` prop) and stay 1.8 s; with Reduce Motion they fade.
- Timers are plain text with equally wide digits: nothing about them rolls or fades. Profile's numbers are plain too: right from the first frame.
- A recipe card opens with a plain push. No Apple zoom and no native press-and-hold preview (both showed ghosts): `CardMenu` is our own menu.
- A step in Cook mode never moves: pages that fit don't scroll, nothing bounces, and timers from other steps sit beside "Step 2 of 13".
- `Segmented`: the pill slides behind the words (320 ms spring) and every option is as wide as the widest, so the pill
  never changes size and never covers a word; the chosen word turns white in 150 ms.
- On tabs that stay mounted, pass the number through `useFocusedValue` so it changes once you're back to see it.
- Small pieces in `components/Feel.tsx`: `FadeUp`, `HeartPop` (pop + 6 dots), `SelectPop`, `FloatHeart`.
- `StruckText` (`ui/Checkbox`) draws the strike-through left to right (200 ms); the browser just shows a struck line.
  The check circle's fill is a 220 ms spring growing from the middle.
- `CardStack` ("Show another"): 300 ms slide, the next card waits at 95%; with Reduce Motion the old card fades away.
- Groceries rows only animate once the tab has been on screen 0.4 s (`useIsFocused`): items added from a sheet or from
  Plan are simply there when you come back (on the iPhone a hidden screen's entering animation left them invisible).
- Grids you can filter: `GridItem` inside `<LayoutAnimationConfig skipEntering skipExiting>`.
- Cook mode's steps are a native pager (`components/StepPager.tsx`, react-native-pager-view; the browser uses
  `StepPager.web.tsx`, without swiping). `page` is the truth; a tap before the last slide has landed jumps straight there.
- Groceries: swipe past 110pt to tick (right) or delete (left); `rowShut` and `rowsClose` must keep the same time and curve.
  Several quick ticks wait for the last one, then move to "In the cart" together.
- The small bar on every tab is 94% page color over the blur, so photos don't tint it.
- Reduce Motion: `fadeInReduced` / `fadeOutReduced` / `reducedFade` (150 ms). Reanimated skips animations when the
  setting is on, so these opt out of that.
- Haptics (Round 6): selection for tabs, chips, segmented, steppers and steps; light for hearts, checks and normal buttons;
  medium for Start cooking and Cook tonight; success for done things; warning for deletes and errors.
- **Press (Round 6):** everything shrinks to 97% (damping 18, stiffness 420, mass 0.6), large cards and photos to 98.5% (`PRESS.card`).
  Opacity never changes, except with Reduce Motion.
- **Between screens (Round 6):** pages push, sheets and full-screen moments slide up. Never a cross-fade.

### Every tap answers at once (Round 6, Part 1)
- The screen changes with the tap; storage and network come after, and a failure quietly puts it back with one message. Never an
  `await` between a tap and what you see.
- **The store:** `useStore()` notes what a component reads and redraws it only when that changes. Tabs and pages you can't see catch
  up 250 ms after the last tap, or as soon as you go somewhere. Saving to the phone (turning it all into text) waits 500 ms.
- **The heart off never deletes and never asks.** A recipe saved from Discover is marked `unsaved`: hidden, but its notes, plan and
  history stay, and the heart brings it back. Deleting is only in the recipe's ⋯ menu. One tap on a Discover photo opens it at once; only the heart saves (the owner's call: no double tap).
- `pushOnce` (`lib/pushOnce.ts`) for opening recipes, Cook mode and sheets, so a double tap never opens two.
- A long list in a `FitSheet` gets `tall={useTooTall(rows, rowHeight)}`, so it opens once, at full height.
- `prefetchHero` (`lib/prefetch.ts`) loads a recipe page's photo as your finger lands, or while it's next in the feed.
- The owner judges speed with `npm run start:prod` (no dev mode).

### Decisions the owner made (keep them)

- **Tabs:** Home, Discover, Import, Plan, Groceries. Profile opens from the avatar on Home; Settings is
  the gear on Profile.
- **Home:** see Round 6, Part 3 above. There is no Cookbook screen any more.
- **Sheets** are as tall as their content: use `components/FitSheet` with `fitSheet` in `_layout`.
  Never a fixed height (the delete sheet's button was cut off). FitSheet only uses a scroll view when the
  content is over 90% of the screen, and its first child is always an empty view: iOS
  (react-native-screens) resizes a scroll view it finds first in a sheet, which left sheets blank.
- **Numbers:** a line height of at least 1.25 × the font size (`numberLine` in `theme/typography`), or iOS cuts
  the tops of the digits off. No text fields or fixed boxes around them that ignore the text size setting.
- **Chef's tips:** each tip in `data/chefTips` says which steps it fits (`when`). No match: no tip.
- **Dinner's served photo:** only Done leaves the screen. If iOS closes the app behind the camera, it opens
  there again (`state/finishReturn`).
- **Recipe cards (Round 3):** title 15pt on 2 lines, then only time · difficulty; no creator name. Discover's
  cards have a small heart (no circle) and press and hold to save; your own recipes on Home have no heart. XP is shown as a reward only on
  Dinner's served. Toasts stay on one line (about 34 characters, 23 with a button; `shortName()`).
- **Explore:** "Trending this week" is hidden when nothing is published.
- **Welcome:** "I already have an account" is hidden.
- **Levels:** Kitchen Cub (a baby fox is a cub; was Kitten), Prep Cook, Home Cook (175 XP), Line Cook (Level 4, 250 XP), Sous
  Chef, Head Chef, Master Chef, Legendary Chef. XP rules unchanged.
- **Flow (Round 3):** Recipe → Gather → Cook → Finished → Home. Only a streak of 3, 7, 14, 30, 50 or
  100 days shows the Streak screen in between. The weekly challenge is claimed from This week on Home.
  Leftovers count for the streak; a freeze can bridge a missed day; "streak at risk" shows in the
  evening.
- **Finished:** one screen, no scrolling: photo, fox, "Dinner's served.", single lines (XP, streak, new badge, the week,
  new level, surprise), then "How was it?". No badge or level pop-up after a meal; one confetti burst.
- **Streak screen:** a "Tomorrow: …" line under the week (the plan first, else a suggestion);
  tapping it opens the recipe.
- **Recipe page:** photo → title → Recipe by → time · calories · level → tabs. The serving size is on the Nutrition tab.
- **Ingredients under headings** ("Marinade", "Glaze"; Round 5, Part 2): `src/lib/ingredientSections.ts` works them out from the
  notes and steps a recipe already has. Recipe page, Gather and the ingredients sheet; groceries still merge.
- **Round 5, Part 3 (identity):** real sentences are ink; grey only for secondary info. Badges are flat hexagons (`components/Medallion.tsx`): each its own
  bright colour (`badgeColor.ts`), one darker edge like the buttons, a bold white icon; a new one pops in. The owner chose
  this over 3D medals: no gradients, gloss or bevels on badges. `Icon` takes `filled` for things that
  are on or earned. Bold orange only on: the streak card (once there's a streak), Dinner's served, celebrations, the streak and
  challenge screens. `EmptyFox` sits on a tinted circle. The timer sound follows the silent switch (it still vibrates).
- **Your photo after cooking** becomes the recipe's cover (store `covers`; the recipe keeps its own picture). Switch back with ⋯ on the
  recipe. Publishing to Discover never uses it.
- **Cook mode:** no fox on Gather, the steps or the chef's tip (a light bulb instead). Step text 28 in the display font.
- **Groceries:** aisles come from one table, `src/lib/aisles.ts` (tests: `scripts/aisles.test.ts`). A list
  from one recipe names it once, at the top. Small caption headers.
- **Profile:** the three numbers, Pro card (free users), streak, earned badges + the next 3, history. Level, XP,
  every badge and the stickers you've found are on `/badges`. No calendar there.
- **Plan:** dinners only. Nothing planned: the week with "Plan my week" above it. "Other meal (breakfast / lunch)" sits at the bottom of the "+ Add dinner"
  picker; meals already planned keep showing.
- **Units:** Metric/US lives only in Settings.
- **Recipes:** Toast Pizza is skipped; don't rename recipes. The star icon is fine.
- **Never show a big "0"** or walls of empty placeholders to a new user; show the next step.
  The streak and XP pills stay hidden until the first cooked dinner.
- **Pro only after the first "Dinner's served":** no paywall at the end of onboarding, no "Try
  free" rows before then; a free limit hit before cooking shows "Let's cook one first!"
  (`offerPro` in `src/lib/pro.ts`).
- **Level rewards:** every level from 2 up brings its title and a sticker (`levelStickers` in
  `src/data/stickers.ts`); the found ones show on the badges screen.
- **Recipe ⋯ menu:** Delete (with a confirm sheet), Change photo and Use my own photo live there.
- **Fox and copy rules (Round 2, Part E):** the fox appears only in onboarding, import in progress and
  success, Dinner's served, the streak, challenge, badge and level celebrations, the weekly recap, the
  paywall, and empty states (always `EmptyFox`: asleep, still). Never on errors or everyday screens.
  Speech bubbles and jokes: only onboarding and celebrations. Everything else is short, warm and plain
  ("8 items", "All done. Time to cook."). Pull to refresh shows three small dots (no fox).
- **His name and lines:** he's Pip until you change it (Settings → Your fox's name); notifications carry his
  name. Celebration lines are in `src/components/mascot/lineBank.ts`. Streak milestones (3, 7, 14, 30, 50, 100)
  get their own line and a sticker. Reminder wording keeps its Gentle / Cheeky / Dramatic choice;
  Cheeky stays the default, and the fox stays in the weekly recap (owner's decision, Round 4).
- **Cook mode is a `transparentModal`**, and Dinner's served removes the recipe page under it, so Done goes
  straight to Home. As a `fullScreenModal`, iOS showed a blank white page in between.
- **Dinner reminder:** off by default; onboarding no longer asks. After your first dinner Home
  asks once. Set in one place, the Reminder screen (time, tone, and "Turn off reminders").
  The Settings row just opens it.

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
- **Press feedback** starts on press-in, on the UI thread: `usePress` in `motion.ts`, used by
  `PressableScale`, `Button`, `IconButton`, `Chip`, `PopCard`, the tab bar. Never use a raw
  `Pressable` for something tappable (backdrops are the only exception).
- **Prefetch:** every fox pose at launch, the first photos of Discover and Your recipes (`lib/prefetch.ts`).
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
- **Import / Explore test server** (fake AI, fixtures, no limits):
  ```bash
  FIXTURES=1 FAKE_AI=1 NO_LIMITS=1 ADMIN_TOKEN=<any test value> PORT=8787 node scripts/import-dev-server.ts
  ```
  - Then start Expo with
    `EXPO_PUBLIC_IMPORT_URL=http://localhost:8787/functions/v1/import-recipe`.
  - Without it, Explore still shows the built-in recipes; "Trending this week" is simply hidden.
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

- **Later (owner):** the import should also pull out the tools a recipe needs and a short chef's
  tip per step. Cook Mode shows tips only where a recipe has them.
- **Discover is a full-screen feed (Dec 2026, the owner keeps it):** `src/components/discover/` (`DiscoverReels`, `Reel`,
  `ReelPhoto`); order, "Cheap" (a guess from the ingredients, recipes have no prices) and photo
  placing in `src/lib/reels.ts`. Never stretch a photo: the app's own have tall versions (`data/tallPhotos.ts`, 1290 × 2500,
  same Unsplash photos); a small one sits sharp over a blurred copy. Pages end where the tab bar starts, so the bar
  (dark mode on this tab, `(tabs)/_layout`) never changes color. The plain View that comes first in the feed must stay
  first (iOS insets). Search is its own page, `app/discover-search`. The older grid: Settings → Discover → Grid.
- **The recipe page is complete from its first frame** (no late parts, no fade-up). From the feed it's a normal push (Round 6).
- **Messages never have "Undo"** (the owner's rule): small actions just happen, with a haptic and a short message under 2 s that
  never covers a button (`ui/Toast.tsx` decides where). Only deleting a recipe asks first.
- **Every sheet, pop-up and menu closes with a tap outside or a swipe down.** Full-screen celebrations use
  `components/SwipeDown`; Import and Pro are sheets (full screen only as steps of the welcome quiz).
- **Cleaner import photos: live since 16 Dec 2026** (since import function version 17, `COVER_CHECK` true; false turns it off). The
  recipe is saved and shown with the ordinary photo (`importedImage.toCheck`), `CoverCleaner` asks the server in the
  background (10 s at most, three app starts) and `SwapPhoto` fades the clean crop in (0.4 s, nothing moves; the user's own
  photo is never replaced). `cleanCrop` keeps the ordinary crop when the new one is worse (`NOT_WORSE`). Weak spot: Gemini is
  sometimes overloaded, and allows about 15 requests a minute on the owner's key.
- **Roll the import back to version 16:** `~/pantry-pop-rollback-v16/rollback.sh` on the owner's Mac (tested). That also
  undoes the cleaner photos and the rough-copy fix below.
- **Daily import limit:** `IMPORT_DAILY_CAP` is 200 (since 20 Dec 2026; resets at 00:00 UTC = 01:00 Dutch time). At the limit the
  app says "That’s all for today." and the real time it lifts; never a rough recipe. Nutrition recounts have their own limit
  (300 a day) and run at most once a day per phone. A broken key or no AI credit is code `setup` ("on our side"), not a limit.
  **Tests never reach the real server** (`src/config.ts` swaps in a dead address in test mode). Roll back to the version before
  this: `~/brio-rollback-v19/rollback.sh`.
- **Rough copies** (AI failed, recipe copied straight from the page): only for that user, marked `rough`, never in
  shared_recipes or the 7-day cache. Importing the link again reads it with the AI and replaces it (`src/lib/roughImport.ts`).
- **Development build (Round 5, part 4):** on hold until the owner has an Apple developer account. Prepared, and linked to
  Expo (project ID in app.json); next is the build command in SETUP.md section 3. Until then the owner tests in **Expo Go**,
  started with `npx expo start --go` (with expo-dev-client installed, plain `expo start` aims at a development build).
- **Later, ask the owner first:** a share-sheet extension (import straight from TikTok's Share
  button) and lock-screen Live Activity timers while cooking.
- **"saves" counts** on Explore are real only for published recipes.
- **Photos to replace** (`docs/photo-report.md`): cottage cheese flatbread, strawberry cream
  squares, garlic parmesan smashed potatoes, baked feta pasta, protein baked oats, crispy samosas,
  crispy rice salmon bites.
- **Round 6, Part 5 (Dec 2026):** the review page is `docs/review/round6/index.html` (every screen and state at 375 × 812 and
  430 × 932, with the checklist and transitions). Rules it enforced: side margins are `layout.screen` (20) everywhere, sheet
  headers included; never two sheets at once (Settings is a pushed page now; from inside a sheet use `swapSheet` in
  `lib/pushOnce.ts`, which closes it first); the bottom bar is solid page colour (no blur); a recipe without a photo shows
  its letter on surface with a hairline.
- **Round 7, Part 0 (Dec 2026):** `TabScreen` fades its sections in only during the screen's first 600 ms, and each wrapper
  is keyed by its section's own key. Before, a section that appeared later (items added from a sheet while Groceries was
  hidden) got a fresh entering animation on an unseen screen, which never ran on the iPhone, so the list looked empty. The
  Add to list sums live in `src/lib/addToList.ts`, tested for every way in (`scripts/addToList.test.ts`). On the tabs, toasts
  sit just above the tab bar (never over a title); elsewhere below the top buttons. Chips that share a row (`Chip fill`) have
  8 pt side padding so "Not again" fits at 375 pt. Round 7 Part 1's identity preview is
  `~/Downloads/pantry-pop-identity.html` (not in the repo); the app's look is unchanged until the owner picks.
- **Round 6 fixes after Part 3 (Dec 2026):** Cook mode steps scroll clear of the timer; Gather tiles are outlined and grow
  wider instead of breaking a word; Dinner's served reserves only the lines it has, the title stays clear of the fox, the three
  rating chips share one row; Paywall's Restore says what it found on the button itself; Home's done card has a shorter
  photo when "Tomorrow" shows, so that line clears the tab bar.
- **Never checked on a real iPhone** (only in the browser so far): haptics and sounds, the fox
  spring and breathing, bottom sheets, the photo zoom, the press-and-hold menu, cook step swipes,
  notifications in each reminder tone. Since the Duo pass also: press feel and the haptics map,
  the tab square sliding, Import's slide up and swipe down, the fox's idle actions, taps, dizzy and
  drop-in, pull to refresh, the bubble typing, the step number rolling, 120 fps.

---

## 9. Tips for the big redesign

- Ask for the plan in parts. Do one part, check 375 and 430, run the tests, commit, push, and give
  a short summary. Then the next part.
- Before touching a screen, read its file. The big ones:
  - `src/app/(tabs)/(recipes)/index.tsx` (Home)
  - `src/app/(tabs)/explore/index.tsx` and `src/components/home/YourRecipes.tsx`
  - `src/app/recipe/[id].tsx`
  - `src/app/cook/[id].tsx`
  - `src/app/progress.tsx` (Profile) and `src/app/reminder.tsx` (reminder tone)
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
