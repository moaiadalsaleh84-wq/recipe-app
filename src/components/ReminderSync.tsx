import { foxNameOf } from '../data/onboarding';
import { useEffect } from 'react';
import { syncDinnerReminders } from '../lib/dinnerReminders';
import { addDays, dayKey } from '../lib/firstWeek';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';

/**
 * Keeps the daily dinner idea up to date: reschedules on launch and whenever the reminder setting,
 * the pantry, the diet or the cooking history changes (cooking today cancels today's). Renders nothing.
 */
export function ReminderSync() {
  const { profile, cooked, allRecipes, hydrated, pantry, pro } = useStore();
  const { enabled, time, tone = 'cheeky' } = profile.reminder ?? { enabled: false, time: '18:00' };
  const saver = !!profile.streakSaver;
  const streak = useStats().streak;
  const fox = foxNameOf(profile);
  const planned = Object.fromEntries((profile.firstWeek ?? []).map((d) => [d.date, d.recipeId]));
  // The day the trial reminder goes out, two days before the trial ends.
  const quietDays = pro?.trialEndsAt ? [dayKey(addDays(new Date(pro.trialEndsAt), -2))] : [];
  const key = [enabled, time, tone, fox, saver, streak, pantry.join('|'), profile.diets.join('|'), profile.goals.join('|'), cooked.length, allRecipes.length, Object.values(planned).join('|'), quietDays.join()].join('#');
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => {
      void syncDinnerReminders({ enabled, time, recipes: allRecipes, pantry, diets: profile.diets, goal: profile.goals, cookedDates: cooked.map((c) => c.date), streakSaver: saver, streak, tone, fox, planned, quietDays });
    }, 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated]);
  return null;
}
