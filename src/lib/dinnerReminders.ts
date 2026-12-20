/**
 * The daily dinner idea, an hour before dinner, on the nights you plan to cook. A notification's text is fixed when
 * it's scheduled, so the app schedules the next 7 days and reschedules whenever it opens or something changes:
 * - never more than one a day (one id per date),
 * - none on a day you already cooked, and none until you've saved a recipe,
 * - none at all unless you said yes; permission is only asked after that yes.
 * Native modules load lazily inside try/catch, so this can never crash the app.
 */
import { Platform } from 'react-native';
import type { Recipe } from '../data/mock';
import { reminderBody } from './reminderText';

const PREFIX = 'pantry-pop-dinner-';
type Notifications = typeof import('expo-notifications');
async function load(): Promise<Notifications | null> {
  if (Platform.OS === 'web') return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

/** Whether notifications can reach you, without asking. "denied": turned off in the phone's Settings. */
export async function reminderPermission(): Promise<ReminderPermission> {
  const N = await load();
  if (!N) return 'unavailable';
  try {
    const perm = await N.getPermissionsAsync();
    if (perm.granted) return 'granted';
    return perm.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/** Asks iOS for permission (only call after the person said yes). True if allowed. */
export async function askReminderPermission(): Promise<boolean> {
  const N = await load();
  if (!N) return false;
  try {
    let perm = await N.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await N.requestPermissionsAsync();
    return perm.granted;
  } catch {
    return false;
  }
}

export type ReminderInput = {
  enabled: boolean;
  /** "HH:MM" */
  time: string;
  /** One planned dinner per date (YYYY-MM-DD), from your saves. */
  ideas: { date: string; recipe: Recipe; have: number; needed: number }[];
  /** Dates that already have a notification (the trial reminder): never two in a day. */
  quietDays?: string[];
};

/** Cancels the scheduled dinner ideas and, if on, schedules them afresh. */
export async function syncDinnerReminders(input: ReminderInput) {
  const N = await load();
  if (!N) return;
  try {
    const scheduled = await N.getAllScheduledNotificationsAsync();
    await Promise.all(scheduled.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => N.cancelScheduledNotificationAsync(n.identifier)));
    if (!input.enabled || !(await N.getPermissionsAsync()).granted) return;
    const [h, m] = input.time.split(':').map(Number);
    for (const idea of input.ideas) {
      const [y, mo, d] = idea.date.split('-').map(Number);
      const at = new Date(y, mo - 1, d, h, m, 0, 0);
      if (at.getTime() <= Date.now() || input.quietDays?.includes(idea.date)) continue;
      await N.scheduleNotificationAsync({
        identifier: `${PREFIX}${idea.date}`,
        content: { title: 'Brio', body: reminderBody({ title: idea.recipe.title, minutes: idea.recipe.minutes, have: idea.have, needed: idea.needed }), data: { recipeId: idea.recipe.id, kind: 'dinner' } },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at },
      });
    }
  } catch {
    // Reminders are a nice-to-have; never break the app over them.
  }
}
