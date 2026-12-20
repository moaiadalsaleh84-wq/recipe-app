import { useEffect } from 'react';
import { answersOf } from '../lib/answers';
import { syncDinnerReminders } from '../lib/dinnerReminders';
import { comingDinners } from '../lib/dinnerPlan';
import { addDays, dayKey } from '../lib/firstWeek';
import { pantryMatch } from '../lib/moods';
import { usePlannedDinners, useSavedDinners } from '../lib/tonightPick';
import { useStore } from '../state/store';

/**
 * Keeps the dinner ideas up to date: reschedules on launch and whenever your saves, answers, pantry or cooking
 * history change (cooking today cancels today's). Renders nothing.
 */
export function ReminderSync() {
  const { profile, cooked, hydrated, pantry, pro } = useStore();
  const { dinners } = useSavedDinners();
  const planned = usePlannedDinners();
  const { enabled, time } = profile.reminder ?? { enabled: false, time: '17:30' };
  const { nightsPerWeek: nights, maxMinutes, weekendsLonger } = answersOf(profile);
  // The day the trial reminder goes out, two days before the trial ends.
  const quietDays = pro?.trialEndsAt ? [dayKey(addDays(new Date(pro.trialEndsAt), -2))] : [];
  const ideas = comingDinners({ now: new Date(), nights, maxMinutes, weekendsLonger, saved: dinners, cooked, planned }).map((d) => ({ date: dayKey(d.date), recipe: d.recipe!, ...pantryMatch(d.recipe!, pantry) }));
  const key = [enabled, time, quietDays.join(), ideas.map((i) => `${i.date} ${i.recipe.id} ${i.recipe.title} ${i.have}`).join('|')].join('#');
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => void syncDinnerReminders({ enabled, time, ideas, quietDays }), 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated]);
  return null;
}
