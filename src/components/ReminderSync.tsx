import { useEffect } from 'react';
import { syncDinnerReminders } from '../lib/dinnerReminders';
import { addDays, dayKey } from '../lib/firstWeek';
import { pantryMatch } from '../lib/moods';
import { useComingDinners } from '../lib/tonightPick';
import { useRecap } from '../lib/useRecap';
import { quietDays as quietOf } from '../lib/weeklyRecap';
import { useStore } from '../state/store';

/**
 * Keeps the dinner ideas up to date: reschedules on launch and whenever your saves, answers, pantry or cooking
 * history change (cooking today cancels today's). Renders nothing.
 */
export function ReminderSync() {
  const { profile, hydrated, pantry, pro } = useStore();
  const coming = useComingDinners();
  const { enabled, time } = profile.reminder ?? { enabled: false, time: '17:30' };
  // The day the trial reminder goes out, two days before the trial ends.
  const trialDay = pro?.trialEndsAt ? dayKey(addDays(new Date(pro.trialEndsAt), -2)) : null;
  // And the Sunday recap's day: never more than one Brio notification a day.
  const { at: recapDate } = useRecap();
  const quietDays = quietOf({ trialReminderDay: trialDay, recapDay: recapDate ? dayKey(recapDate) : null });
  const ideas = coming.map((d) => ({ date: dayKey(d.date), recipe: d.recipe!, ...pantryMatch(d.recipe!, pantry) }));
  const key = [enabled, time, quietDays.join(), ideas.map((i) => `${i.date} ${i.recipe.id} ${i.recipe.title} ${i.have}`).join('|')].join('#');
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => void syncDinnerReminders({ enabled, time, ideas, quietDays }), 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated]);
  return null;
}
