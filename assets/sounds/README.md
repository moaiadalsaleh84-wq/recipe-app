# App sounds

Every sound the app plays is in this folder. To use a bought sound pack, replace a file with one of the **same name**
(`.wav`, 16-bit PCM, 44.1 kHz). No code changes are needed.

| File | When it plays | Ideal length | Notes |
|---|---|---|---|
| `tick.wav` | Ticking something off: shopping list, "Gather" in cook mode, "have it" on a recipe | 0.05–0.2 s | Heard very often: soft and short |
| `celebrate.wav` | The last item is ticked: whole shopping list, or everything gathered | 0.8–1.5 s | A small happy flourish |
| `stamp.wav` | The stamp lands (finished dinner, onboarding deal) | 0.2–0.4 s | A dry, low thump on paper, no ring |
| `timer-chime.wav` | A timer finishes while the app is open. **Repeats until Stop** | 2–29 s | Must loop cleanly: end quiet, no click. Now: 24 s cut from “The Final Fold” (from 0:48) |
| `timer-alarm.wav` | A timer finishes while the app is closed (the notification's sound) | 10–29 s | Now: the same 24 s cut. iOS ignores files over 30 s. See “The timer on a locked phone” below |
| `success.wav` | Not used by the app at the moment | – | No need to buy |

`python3 scripts/make-sounds.py` makes the placeholder `tick`, `success`, `celebrate` and `stamp` sounds. **Don't run it
after adding bought sounds:** it writes over those files. It leaves the two timer sounds alone.

## The timer on a locked phone

A finished timer rings by notification: one at the end, then every 5 seconds for a minute, until you open the app or stop it.

- **Expo Go:** the phone's own notification sound (`default`). Expo Go can't carry our sounds.
- **A real build:** `timer-alarm.wav`. It's registered in `app.json` (the `expo-notifications` plugin's `sounds`), so
  it's copied into the app; after changing the file, make a new build. Each new ring cuts off the one before and starts
  the sound again, so only the first 5 seconds are heard until the last ring: pick a sound that works that way.
- Silent mode mutes notifications in both. Ringing through it needs AlarmKit (an Apple Developer account).
