import { useMemo } from 'react';
import { addDays, dayKey } from './firstWeek';
import { useStore } from '../state/store';
import { useMilestones } from './useMilestones';
import { weekKeyOf } from './run';
import { recapAt, weekRecap } from './weeklyRecap';

/** This week's recap, and when its notification goes out (null: none). Everything from real history. */
export function useRecap(week?: string) {
  const { cooked, profile, pro } = useStore();
  const { rescues, earned } = useMilestones();
  const enabled = !!profile.reminder?.enabled;
  // The trial reminder goes out two days before the trial ends.
  const trialReminderDay = pro?.trialEndsAt ? dayKey(addDays(new Date(pro.trialEndsAt), -2)) : undefined;
  return useMemo(() => {
    const now = new Date();
    const key = week ?? weekKeyOf(now);
    const recap = weekRecap({ cooked, rescues, earned, week: key });
    const at = recapAt({ now, cookedThisWeek: weekRecap({ cooked, rescues, earned, week: weekKeyOf(now) }).dinners, enabled, trialReminderDay });
    return { recap, at };
  }, [cooked, rescues, earned, enabled, trialReminderDay, week]);
}
