import { useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { levelStickers, levelSticker } from '../data/stickers';
import { BADGES, XP, levelFor } from '../lib/progress';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { pop } from '../theme';
import { useCelebrate } from './Celebration';

/**
 * Watches what you do and hands out badges, list-completion XP and level-ups, and celebrates them
 * full screen: a new badge, or a new level. A badge that also brings a level is one celebration
 * (the level is a line on the badge's card). After a meal there's no pop-up at all: the Dinner's
 * served screen says it. Renders nothing.
 */
export function ProgressWatcher() {
  const store = useStore();
  const celebrate = useCelebrate();
  const lastStreak = useRef<number | null>(null);
  const { cooked, customRecipes, plan, favorites, fun, groceries, unlockBadges, addListDone, addStickers, setLastLevel, onboarded } = store;
  // Finishing a meal: badges and levels are recorded here and shown as lines on that screen.
  const cooking = useSegments()[0] === 'cook';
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
    // The streak has its own screen after cooking, on milestone days only (Finished → Streak), and
    // leftovers/freezes say so in a toast, so nothing pops up here for it. Badges, then a new level.
    lastStreak.current = streak;
    if (newlyEarned.length) {
      unlockBadges(newlyEarned.map((b) => b.id));
      // One celebration for the moment, never two in a row: the badge(s), and a level the new XP
      // brings (now, or a moment later once the badge XP counts) as a line on the same card.
      const after = levelFor(stats.xp + newlyEarned.length * XP.badge);
      const newLevel = Math.max(level, after.level);
      const levelTitle = after.level >= level ? after.title : title;
      const sticker = newLevel > fun.lastLevel ? levelSticker(newLevel) : undefined;
      const also = newLevel > fun.lastLevel ? `And you’re now Level ${newLevel}, a ${levelTitle}!${sticker ? ` New sticker: ${sticker.name}.` : ''}` : undefined;
      if (newLevel > fun.lastLevel) {
        setLastLevel(newLevel);
        const owedNow = levelStickers.filter((st) => st.level <= newLevel && !(fun.stickers ?? []).includes(st.id)).map((st) => st.id);
        if (owedNow.length) addStickers(owedNow);
      } else if (owedStickers.length) addStickers(owedStickers);
      if (cooking) return;
      const b = newlyEarned[0];
      celebrate(
        newlyEarned.length === 1
          ? { kind: 'badge', title: 'New badge!', message: `${b.title}: ${b.hint.charAt(0).toLowerCase()}${b.hint.slice(1)}. +${XP.badge} XP`, icon: b.icon, color: pop.leaf, also }
          : { kind: 'badge', title: `${newlyEarned.length} new badges!`, message: `${newlyEarned.map((x) => x.title).join(', ')}. +${newlyEarned.length * XP.badge} XP`, icon: b.icon, color: pop.leaf, also },
      );
      return;
    }
    if (owedStickers.length) addStickers(owedStickers);
    if (level > fun.lastLevel) {
      setLastLevel(level);
      if (cooking) return;
      const sticker = levelSticker(level);
      celebrate({ kind: 'level', title: `Level ${level}!`, message: `You’re now a ${title}.${sticker ? ` New sticker: ${sticker.name}.` : ''}`, icon: 'crown', color: pop.white });
    } else if (level < fun.lastLevel) {
      setLastLevel(level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnedKey, level, onboarded, streak]);

  return null;
}
