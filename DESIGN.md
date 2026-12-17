# Pantry Pop design

> **Older than the app.** The look changed on 17 Dec 2026 to the calm, premium one: see
> [docs/HANDOFF.md](docs/HANDOFF.md) section 5 and `src/theme/`. Colors, fonts, buttons and boxes below no longer apply; the
> fox, tone of voice and touch sizes still do.

How the app looks and sounds after the dark redesign (Dec 2026, 22 mockup screens, listed in
[docs/redesign-spec.md](docs/redesign-spec.md)). **Read this before changing anything visual.**
If a change isn't asked for, don't make it.

All values live in code; the code is the source of truth:
- colors, fonts, type scale, spacing, radius, motion: [`src/theme/index.ts`](src/theme/index.ts)
  (`night` = the new tokens; `pop` = older names re-pointed at the dark palette)
- shared pieces: [`src/components/night/`](src/components/night) (labels, pills, bubble, chips,
  cards, bars, tiles) and [`src/components/pop/PopButton.tsx`](src/components/pop/PopButton.tsx)
- the fox: [`src/components/mascot/Fox.tsx`](src/components/mascot/Fox.tsx)
- the numbers every screen shows: [`src/state/stats.ts`](src/state/stats.ts) (`useStats()`)

## The look in one line

A warm, dark kitchen at night: near-black pages, dark cards, cream text, big food photos, bright
accents that each mean one thing, chunky 3D buttons, and an orange fox who cheers you on.

## Colors

Page `#0E0D0C`, card `#1A1917`, raised (things on a card) `#242320`.
Text `#F3EFE8`, secondary `#A39E96`, tertiary `#8E897F`. Divider: text at 14%.
Edges and borders `#2E2C29`; progress tracks `#2E2D2B`.

Accents. **Each has one meaning; don't use it for anything else:**

| Accent | Hex | Means |
| --- | --- | --- |
| pink | `#FF8FB1` | today, tonight, the weekly challenge, selected |
| saffron | `#FFC857` | the streak, cooked days |
| green | `#7BD88F` | cooked, at home, done |
| sky | `#8EC5FF` | timers, the streak freeze |
| lilac | `#C3A6FF` | XP and level |
| amber | `#FFB340` | warnings ("streak at risk") |

Each accent has a tint (14% on the page) for soft fills and a line (30%) for borders.
Text on bright fills is `#0E0D0C`; on the pink challenge card `#2A0F18`.

## Fonts

- **Bricolage Grotesque condensed** (78% width, ExtraBold, display optical size;
  `BricolageCondensed-ExtraBold`): big headlines and numbers. largeTitle 41, hero 44.
- **Bricolage Grotesque** normal width (`BricolageDisplay-*`): titles, buttons and row titles.
  display 30, title2 24, title3 20, cardTitle 18, step 28, button 20 (small 17).
- **Inter**: reading text. item 17, body 16, subhead 14; speech bubbles Inter 600, 16.
- **IBM Plex Mono** 500, 12, UPPERCASE: small labels ("TONIGHT'S PICK", "40 XP TO SOUS CHEF"),
  amounts and times.

The font files are custom cuts made from the variable font (`assets/fonts/`).

## Spacing, corners, tap size

Screen margin 20, gap between cards 12, between sections 28, card padding 16.
Cards and photos radius 16, buttons 14, chips 18. Minimum tap size 44pt.

## Buttons

`PopButton`, Duolingo-style 3D: a face on a 4pt bottom edge. While pressed the face moves down
4pt onto the edge (90 ms in, 160 ms out) with a light haptic. Large 56 tall, small 44.
- **primary**: cream face, dark label, `#A9A296` edge. One per screen: the main action.
- **secondary**: page-colored face, 2px `#2E2C29` border and edge.
- **selected**: pink label and border on a pink tint ("Cheeky", "Loved it").

Text links (`TextButton`) are one style everywhere: cream Inter SemiBold with a soft underline
(never grey bold, which reads as disabled); `small` inside help lines; red only for delete. Round 40pt icon buttons are dark cards (on photos:
see-through dark).

## Layout and pieces

- **Five tabs**, each with its own color when selected: Home (pink), Explore (sky), Cookbook
  (saffron), Plan (green), Groceries (lilac). Profile opens from the avatar on Home.
- **Top bar** on the tabs: the screen title, then the streak pill (saffron flame) and the XP pill
  (lilac bolt).
- **Speech bubbles**: dark card, 2px edge border, a tail that always points at the fox.
- **Recipe tiles** (Explore, Cookbook): the photo with radius 16 and no box, a mono kicker, the
  title (2 lines) and one meta line. Explore tiles have a small heart; Cookbook tiles don't.
  Explore is a two-column staggered grid (tall and wide photos alternating).
- **Pink challenge card** on Home: "WEEK 48 · CHALLENGE", the goal, progress segments.
- **Toasts**: sonner-native, at the bottom. **Sheets**: @gorhom/bottom-sheet, shown inside a
  see-through Modal (`src/components/BottomSheet.tsx`; the library's own portal drew nothing).
- **Loading**: shimmering skeleton tiles in the tile's shape (`SkeletonTile`), never a spinner on
  an empty page. **Offline / permission off / empty**: a short card or the fox, with the next step.
- **Top of the screen**: no extra header bar on the tabs; every screen without a header has a
  `TopFade` (solid behind the clock, then a short fade), so nothing scrolls under the time.
- **Bottom**: every scroll view ends with room for the tab bar or its bottom buttons.
- **Touch targets**: at least 44pt (use `hitSlop` when the visible shape is smaller).
- **Contrast**: WCAG AA (4.5:1 for body text, 3:1 for large); dark text on bright fills. No text
  under 11pt.

## The fox

Only the owner's PNG artwork (`assets/mascot/fox-<pose>.png`, 26 poses), **never redrawn or
recolored**. After adding or replacing art, run `node scripts/fox-images.mjs`.

- One component: `<Mascot pose size mood onPress>`. Peeking over a card: `<MascotPerch>`, which
  puts the art's cut edge (`POSE_CUTS`) exactly on the card edge so the cut never shows.
- Clean art only: no specks, halos or stray lines. Check every pose at 3x after any change.
- **FoxController** (`src/components/mascot/controller.ts`) decides his pose, size and mood from
  context (time of day, streak, what you're doing): `foxMood`, `MOOD_POSE`, `FOX_SIZE` (hero 200,
  side 136, perch 96, small 64).
- **Never still:** arrives every time his screen opens (pop, drop or peek, with an overshoot),
  breathes (1 → 1.02 over 3 s), sways a little, and every 6–10 s hops, tilts his head or swaps pose.
- **Tap:** squash and stretch, a hop, a light haptic, a happy pose and a bubble with a short line
  (drawn at the root by `FoxBubble.tsx`, so it's never clipped). Five quick taps: dizzy.
- **Reactions** (`foxReact`): hop when you tick something, nod after a cooking step, cheer when a
  timer ends; the grocery fox is overwhelmed by a long list.
- **Always on a surface:** a card edge (`MascotPerch`) or a soft floor shadow (`shadow`).
- Pose changes cross-fade (160 ms). Reduce Motion: a still image that fades in.
- **A friend:** named by you (default Pip), says "we", remembers your dishes and your streak; his
  lines (`lineBank.ts`) are specific and never guilt-trip. Daily hello on Home, milestone lines.
- He appears where he adds feeling: greetings, empty states, celebrations, the reminder screen,
  Profile. One short line in a bubble (about 12 words).

## Motion

One system: [`src/motion.ts`](src/motion.ts) (springs, durations, curves, `usePress`) and
[`src/lib/haptics.ts`](src/lib/haptics.ts). Everything runs on the UI thread (Reanimated).

- **Press:** every tappable shrinks to 97% (small things 96%) in 90 ms and springs back softly;
  3D buttons also drop 4pt onto their edge.
- **Haptics:** light = taps; selection = chips, tabs, steppers; medium = ticking an ingredient or a
  grocery, finishing a step; success = dinner, badge, streak, challenge; warning = delete. Never
  two at once.
- **Tabs:** 180 ms cross-fade with a 6pt upward drift; the tinted square slides, the icon pops.
- **Screens:** recipe tile → recipe page zooms (iOS); Import and Cook slide up full screen (Import
  swipes down to close); Cook steps slide sideways and can be swiped; the step number rolls.
- **Celebrations:** dark blur fades in, the card grows 0.9 → 1 with a bounce, the fox drops onto
  its top edge, one confetti burst, numbers roll up.
- **Sheets and menus** spring open and closed; backdrops fade.
- **Lists:** items arrive with a 35 ms stagger (max 8); removed rows fade while the rest slide up.
- **Numbers** roll digit by digit (`CountUp`); progress bars and segments fill with a spring.
- **Images and skeletons** fade in (180 ms).
- **Bounce** only in rare, happy moments (celebrations, the fox, a check or tab icon popping).
- Everything respects Reduce Motion (no confetti or bounce; things simply fade in).

## Tone of voice

- The fox: warm, funny, a little dramatic, your biggest fan. Never preachy about food.
- The reminder tone (Gentle, Cheeky, Dramatic) changes the notification text.
- Interface text: plain, friendly, sentence case. Buttons say exactly what happens.
- Honest: no fake timers, invented reviews, pretend data or hidden prices. Imported recipes always
  credit and link their creator; built-in recipe photos come only from Unsplash or Pexels.

## Do not change

Unless the owner explicitly asks for it:

1. The dark palette and what each accent means.
2. The fonts: Bricolage condensed and normal, Inter, IBM Plex Mono.
3. The 3D buttons (cream primary, dark secondary, pink selected).
4. The fox artwork, his poses and how he perches on cards.
5. The five tabs and their colors; the streak and XP pills.
6. Corner radii, spacing and the 44pt minimum tap size.
7. Tone of voice and the honesty rules.
