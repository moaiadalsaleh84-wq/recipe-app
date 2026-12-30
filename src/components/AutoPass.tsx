import { useEffect, useRef } from 'react';
import { autoPass } from '../lib/run';
import { useStore } from '../state/store';
import { useToast } from './ui/Toast';

/** "Life happens": when last week ended with no dinner and a run to protect, the pass keeps the run, once, and says so. Renders nothing. */
export function AutoPass() {
  const { hydrated, cooked, fun, addPassWeek } = useStore();
  const toast = useToast();
  const done = useRef(false);
  useEffect(() => {
    if (!hydrated || done.current) return;
    const week = autoPass(cooked.map((c) => c.date), fun.passWeeks ?? [], new Date());
    done.current = true;
    if (!week) return;
    addPassWeek(week);
    // Not cancelled when the state changes: it is said once.
    setTimeout(() => toast({ message: 'Your pass saved your run.', icon: 'bookmarkFill' }), 1400);
  }, [hydrated, cooked, fun.passWeeks, addPassWeek, toast]);
  return null;
}
