# Brio design system

This file replaces the old Pantry Pop DESIGN.md. The owner approved the full redesign to "Brio"
(December 2026). The pictures in `design-handoff/screens/` show what to build. The files in
`design-handoff/source/` are the HTML/CSS mockups behind those pictures, with every exact
color, size, spacing and icon. When a picture and a number disagree, trust the number in
`source/`.

## The idea in one line

Brio is the recipe app that gets you to **cook** what you save. Saving is easy. The reward
(a stamp) only comes when a dinner is actually cooked.

## Colors

| Token | Hex | Use |
|---|---|---|
| ink | `#000000` | Text, **all main buttons**, selected states |
| ink-2 | `#5E5A52` | Secondary text |
| ink-3 | `#8C877D` | Hints, disabled |
| paper | `#FFFFFF` | Page background |
| fill | `#F2F0EB` | Cards, unselected options, chips |
| line | `#E8E5DE` | Dividers |
| butter | `#FFD23F` | "Today / now" surfaces, selected tiles, highlights |
| butter-deep | `#E8B400` | Butter shadows, caret |
| butter-ink | `#5C4700` | Text on butter |
| tomato | `#FF4A1C` | **Stamp ink only** (plus tiny live markers such as the "serve" line in a chart). Never a button. |
| basil | `#1E8A4C` | "Have it", done, success ticks |
| basil-soft | `#E1F3E7` | Background behind basil |
| basil-text | `#136638` | Text on basil-soft |

Butter surfaces get a faint paper grain (see `.butter::after` in `source/base.css`, about 16% opacity).

## Type

- **Display:** Bricolage Grotesque, weight 800, width 87%, tight tracking (about -0.015em).
  Headlines, numbers, button labels (weight 700, width 90%).
  Use `@expo-google-fonts/bricolage-grotesque`. If the width axis isn't available on device,
  use the closest condensed look and keep weight 800.
- **Reading text:** the system font (SF Pro). The mockups use Inter as a stand-in.
- Sizes: 50 / 40 / 30 / 22 / 18 for titles, 17 body, 15 callout, 13 footnote, 12 caption.

## Shapes and parts

- **Buttons:** height 56, radius 18. Black face with a thin 2 px darker lip (`#3a3a3a`)
  and a soft shadow. Pressing pushes the face down 2 px. Secondary button: white with a 2 px black
  outline. On black screens, the main button is butter. **No orange buttons.**
- **Plates:** food photos are round, with a white rim and a soft warm shadow (`.plate` in base.css).
- **Stamps:** rubber-stamp marks with uneven ink, rough edges and small gaps. Kinds: date
  ("cooked by sam", 18 dec), solid, star ("1st time"), fav. Exact recipe: the `stamp()` function
  in `source/kit.js`. On device, use `@shopify/react-native-skia` (turbulence + displacement) to
  get the rough ink. Plain `react-native-svg` can't do the filter.
- **Tab bar:** floating glass pill with 4 tabs (Today, Recipes, List, Wall) and a separate round
  black "+" button for saving. The active tab gets a butter pill.
- **Options in questions:** rows with radius 20 on `fill`. Selected = black row, white text, butter tick.
- **Corners:** cards 20–30, chips fully round.

## Pattern (approved 30 Dec 2026)

Flat butter looked empty, so butter surfaces carry a very faint print of **kitchen doodles** (`BrioPattern`, drawn
with react-native-svg): whisk, fried egg, chili, fork, spoon, knife, chopsticks, tomato, garlic, frying pan,
noodle bowl, pot with steam, leaf. One line weight, round caps, small random turns and sizes, never the same doodle
side by side.

- **Opacity:** ink at 6.5% inside the app, 8% on share cards (so it shows on a phone story). Never more than 8%.
- **Same density at every width** (62-point cells); it is drawn once and cached, so it costs nothing while scrolling.
- **Where:** butter surfaces only, through `Grain` (the grain plus the print): the Today header, the butter
  onboarding screens (first screen, deal, share), the paywall top (a butter band that reaches up behind the
  clock), the finish screen's sky, cook mode's header (it fades out under the header), and the share cards.
- **Where not:** Recipes, List, Wall, Settings, sheets and the recipe page stay white, with cards and photos for color.
  Butter is the accent, not the wallpaper: big moments and highlights (selected chips, tonight's ring, key cards).
- No new colors. The print is ink only. Text on top must always read easily.

## Tone and honesty (unchanged, still strict)

- Short, warm, plain words. Talk like a friend in the kitchen.
- Honest: no fake timers, invented reviews, pretend data or hidden prices.
- Never claim something happened unless it really did. For example, the "waiting for your first
  recipe" screen only moves on when a recipe really arrives.
- Prices and trial dates are always shown in full before paying.
- No login needed to use the app. Sign-in and backup are optional, in Settings.
- Notifications: never more than one a day.

## What's gone

- The mascot (Biscuit) and the cats are removed from the design.
- The cream/terracotta Pantry Pop look and Fredoka are replaced by the above.
- The old tabs (Recipes, Plan, Pantry, Groceries, Progress) become Today, Recipes, List, Wall + "+".
  Plan lives inside Today and the week view. Pantry lives inside the List and the fridge photo.

## Do not change without asking the owner

The palette above, the fonts, black buttons, stamps as the only reward, the 4 tabs + "+",
the round plates, the honesty rules, and no mascot.
