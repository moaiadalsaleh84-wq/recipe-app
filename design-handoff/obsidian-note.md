# Recipe app: session summary

## What the app is
Brio (was Pantry Pop): an Expo / React Native recipe app. The idea: the app that gets you to
**cook** what you save. You save recipes from TikTok, Instagram, websites or family cards, and
you get a stamp only when you actually cook one.

## What we built so far (design only, in a cloud session)
- Picked identity **B, Bold Pop**: butter yellow + black, Bricolage Grotesque, round plate photos, rubber stamps.
- 27 app screens (Today, recipes, cook mode, list, the Wall, poster, widgets and more).
- 7 signature features designed: Serve at, waste-free week, fridge photo, your version,
  family card scan, cook together, hands-free.
- A 24-screen onboarding (about 3 minutes, no login): questions → insight → kitchen setup →
  share-shortcut practice → "kitchen deal" (hold to stamp) → first week → honest paywall at the end.
- A handoff package (`brio-handoff.zip`) for Claude Code: pictures, mockup source with exact values,
  a new DESIGN.md and a step-by-step build guide.

## Decisions
- Drop the mascot (Biscuit) and the cats. The stamp is the character.
- **Main buttons are black.** Orange (tomato) only for stamp ink. It felt cheap as a button color.
- No login. Optional sign-in and backup in Settings.
- Long onboarding with the paywall at the end, but honest: clear trial timeline, reminder on day 5, easy "Not now".
- The share shortcut is taught as a practice run (spotlight + touch point), not hand-drawn arrows.
- Build in small steps (step 0 = read and plan), with screenshots and a summary after each.

## Saved versions
- Branch `claude/jolly-fermat-gnsc4q`: no code changes from the design sessions.

## Real vs mock
- Everything so far is design mockups. Recipe extraction from videos, the iOS share extension,
  the fridge photo and cook-together aren't built yet.
- RevenueCat (`react-native-purchases`) is already in the project for the paywall.

## Lessons learned
- Check designs at real size. Small things (wrong weekday, clipped text, an overlap) show up only there.
- Keep claims honest: no invented numbers or reviews.
- Building everything in one go turns out badly. One step at a time, check, then continue.

## Open tasks / next steps
1. Unzip the handoff into the repo and run step 0 with Claude Code.
2. Then steps 1–12 from `design-handoff/START-HERE.md`, one at a time.
3. Decide on version 1 scope (suggested: saving, Today, cook mode, stamps, Wall, Serve at, your version).
4. Plan the real iOS share extension (needs a dev build via EAS).
