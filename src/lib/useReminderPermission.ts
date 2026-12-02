/**
 * The notification permission, checked again whenever the app comes back to the front (after a
 * trip to Settings). In development, `?perm=denied` on the reminder screen shows the "off" state.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { reminderPermission, type ReminderPermission } from './dinnerReminders';

export function useReminderPermission(override?: string) {
  const [perm, setPerm] = useState<ReminderPermission>('unavailable');
  const forced = __DEV__ && override === 'denied';
  useEffect(() => {
    if (forced) return;
    let live = true;
    const check = () => void reminderPermission().then((p) => live && setPerm(p));
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      live = false;
      sub.remove();
    };
  }, [forced]);
  return forced ? 'denied' : perm;
}
