import { useEffect } from 'react';
import { syncRecap } from '../lib/recapSync';
import { useRecap } from '../lib/useRecap';
import { useStore } from '../state/store';

/** Keeps the Sunday recap notification right: scheduled only while notifications are on and you cooked this week. Renders nothing. */
export function RecapSync() {
  const { hydrated } = useStore();
  const { recap, at } = useRecap();
  const key = `${at?.getTime() ?? 'none'}#${recap.dinners}#${recap.rescued}`;
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => void syncRecap({ at, recap }), 900);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated]);
  return null;
}
