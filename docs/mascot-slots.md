# The fox

`src/components/mascot/Fox.tsx`: `<Fox pose="…" size={…} />`, and `<FoxSays pose="…" text="…" />`
for the fox with one short speech bubble.

He breathes gently (up 2pt and back, 2.4 s) and blinks every 4–7 s. No scale pops. With Reduce
Motion he's a still picture. He only appears where he adds feeling, never as decoration.

## Poses

`idle`, `happy`, `wave`, `reading`, `oops`, `chef`, `alert`, `cheer`, `sleepy` (see `foxPoses.ts`).

## Adding the artwork

1. Put transparent PNGs in `assets/mascot/`, named `fox-<pose>.png` (for example `fox-happy.png`).
   For blinking, add the same pose with closed eyes as `fox-<pose>-blink.png` (optional).
2. Run `node scripts/fox-images.mjs`. It writes `src/components/mascot/foxImages.ts`.

A pose without a PNG uses the drawn fox (`FoxArt.tsx`), so every spot works before the art is in.

## Where he is

Emotion only: onboarding, import in progress and success, Dinner's served, celebrations (streak,
challenge, badge, level, weekly recap), the paywall, and empty states (`EmptyFox`, asleep). Nowhere else.
Speech bubbles only in onboarding and celebrations.
