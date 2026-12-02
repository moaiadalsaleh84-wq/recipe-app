import { useEffect, useRef } from 'react';
import { levelStickers, levelSticker } from '../data/stickers';
import { BADGES, XP, levelFor } from '../lib/progress';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { pop } from '../theme';
import { useCelebrate } from './Celebration';

/**
 * Watches what you do and hands out badges, list-completion XP and level-ups, and celebrates them
 * full screen: the streak growing, a new level, a new badge (one after another). Renders nothing.
 */
export function ProgressWatcher() {
  const store = useStore();
  const celebrate = useCelebrate();
  const lastStreak = useRef<number | null>(null);
  const { cooked, customRecipes, plan, favorites, fun, groceries, unlockBadges, addListDone, addStickers, setLastLevel, onboarded } = store;
  const ready = useRef(false);
  const listWasDone = useRef<boolean | null>(null);

  // A finished grocery list (every item ticked) counts once each time it becomes complete.
  const total = groceries.length;
  const allDone = total > 0 && groceries.every((g) => g.checked);
  useEffect(() => {
    if (listWasDone.current === false && allDone) addListDone();
    listWasDone.current = allDone;
  }, [allDone, addListDone]);

  // One source for the streak (cooked dinners and leftovers, freezes bridge a day) and XP.
  const stats = useStats();
  const streak = stats.streak;
  const input = { cooked, customRecipes, plan, favorites, fun, streak };
  const newlyEarned = BADGES.filter((b) => !fun.badges.includes(b.id) && b.earned(input));
  const { level, title } = stats.level;
  const earnedKey = newlyEarned.map((b) => b.id).join(',');
  // Each level from 2 up comes with a sticker (kept, even if XP ever drops).
  const owedStickers = levelStickers.filter((s) => s.level <= level && !(fun.stickers ?? []).includes(s.id)).map((s) => s.id);

  useEffect(() => {
    if (!onboarded) return;
    if (!ready.current) {
      // First run after launch: record silently, never celebrate old progress.
      ready.current = true;
      lastStreak.current = streak;
      // Badges unlocked here add XP, which can tip you into a new level: record that level too,
      // so it isn't celebrated a moment later as if it just happened.
      const settled = levelFor(stats.xp + newlyEarned.length * XP.badge).level;
      if (newlyEarned.length) unlockBadges(newlyEarned.map((b) => b.id));
      const owedNow = levelStickers.filter((s) => s.level <= settled && !(fun.stickers ?? []).includes(s.id)).map((s) => s.id);
      if (owedNow.length) addStickers(owedNow);
      if (settled !== fun.lastLevel) setLastLevel(settled);
      return;
    }
    // The streak itself is celebrated by its own screen after cooking (Finished → Streak), and
    // leftovers/freezes say so in a toast, so nothing pops up here for it. Badges, then a new level.
    lastStreak.current = streak;
    if (newlyEarned.length) {
      unlockBadges(newlyEarned.map((b) => b.id));
      for (const b of newlyEarned) celebrate({ kind: 'badge', title: 'New badge!', message: `${b.title}: ${b.hint.charAt(0).toLowerCase()}${b.hint.slice(1)}. +25 XP`, icon: b.icon, color: pop.leaf });
    }
    if (owedStickers.length) addStickers(owedStickers);
    if (level > fun.lastLevel) {
      setLastLevel(level);
      const sticker = levelSticker(level);
      celebrate({ kind: 'level', title: `Level ${level}!`, message: `You’re now a ${title}.${sticker ? ` New sticker: ${sticker.name}.` : ''}`, icon: 'crown', color: pop.lilac });
    } else if (level < fun.lastLevel) {
      setLastLevel(level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnedKey, level, onboarded, streak]);

  return null;
}
