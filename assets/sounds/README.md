# App sounds

Every sound the app plays is in this folder. To use a bought sound pack, replace a file with one of the **same name**
(`.wav`, 16-bit PCM, 44.1 kHz). No code changes are needed.

| File | When it plays | Ideal length | Notes |
|---|---|---|---|
| `tick.wav` | Ticking something off: shopping list, "Gather" in cook mode, "have it" on a recipe | 0.05–0.2 s | Heard very often: soft and short |
| `celebrate.wav` | The last item is ticked: whole shopping list, or everything gathered | 0.8–1.5 s | A small happy flourish |
| `stamp.wav` | The stamp lands (finished dinner, onboarding deal) | 0.2–0.4 s | A dry, low thump on paper, no ring |
| `timer-chime.wav` | A timer finishes while the app is open. **Repeats until Stop** | 2–29 s | Must loop cleanly: end quiet, no click. Now: 24 s cut from “The Final Fold” (from 0:48) |
| `timer-alarm.wav` | A timer finishes while the app is closed (the notification's sound) | 10–29 s | Now: the same 24 s cut. iOS ignores files over 30 s. Needs a new build; Expo Go plays the phone's own sound |
| `success.wav` | Not used by the app at the moment | – | No need to buy |

`python3 scripts/make-sounds.py` makes the placeholder `tick`, `success`, `celebrate` and `stamp` sounds. **Don't run it
after adding bought sounds:** it writes over those files. It leaves the two timer sounds alone.
