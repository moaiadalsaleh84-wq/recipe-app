import { useMemo } from 'react';
import { useStore } from '../state/store';
import { answersOf } from './answers';
import { mergeEarned, milestoneStatus, rescueDates, type Status } from './milestones';

/** The milestone stamps from your real history: each one's status, and everything earned (kept ones included). */
export function useMilestones() {
  const { cooked, getRecipe, savedAt, profile, fun } = useStore();
  const nights = answersOf(profile).nightsPerWeek;
  const dusty = profile.dusty !== false;
  return useMemo(() => {
    const rescues = dusty ? rescueDates(cooked, getRecipe, savedAt) : [];
    const status: Status[] = milestoneStatus({ cooked, rescues, nights });
    const earned = mergeEarned(fun.milestones, status);
    return { status, earned, rescues, saved: fun.milestones ?? {} };
  }, [cooked, getRecipe, savedAt, nights, dusty, fun.milestones]);
}
