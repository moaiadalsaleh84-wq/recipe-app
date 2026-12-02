import { foxNameOf } from '../data/onboarding';
import { useEffect } from 'react';
import { syncDinnerReminders } from '../lib/dinnerReminders';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';

/**
 * Keeps the daily dinner idea up to date: reschedules on launch and whenever the reminder setting,
 * the pantry, the diet or the cooking history changes (cooking today cancels today's). Renders nothing.
 */
export function ReminderSync() {
  const { profile, cooked, allRecipes, hydrated, pantry } = useStore();
  const { enabled, time, tone = 'cheeky' } = profile.reminder ?? { enabled: false, time: '18:00' };
  const saver = !!profile.streakSaver;
  const streak = useStats().streak;
  const fox = foxNameOf(profile);
  const key = [enabled, time, tone, fox, saver, streak, pantry.join('|'), profile.diets.join('|'), profile.goals[0] ?? '', cooked.length, allRecipes.length].join('#');
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => {
      void syncDinnerReminders({ enabled, time, recipes: allRecipes, pantry, diets: profile.diets, goal: profile.goals[0], cookedDates: cooked.map((c) => c.date), streakSaver: saver, streak, tone, fox });
    }, 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated]);
  return null;
}
