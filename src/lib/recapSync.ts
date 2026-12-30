/**
 * Schedules (or cancels) the Sunday recap notification. A notification's words are fixed when it is scheduled, so the
 * app reschedules whenever the week's cooking changes. Native modules load lazily in try/catch: this can never crash
 * the app, and on the web it does nothing.
 */
import { Platform } from 'react-native';
import { recapText, type Recap } from './weeklyRecap';

const ID = 'brio-week-recap';

export async function syncRecap(input: { at: Date | null; recap: Pick<Recap, 'week' | 'dinners' | 'rescued'> }) {
  if (Platform.OS === 'web') return;
  try {
    const N = await import('expo-notifications');
    await N.cancelScheduledNotificationAsync(ID).catch(() => {});
    if (!input.at || !(await N.getPermissionsAsync()).granted) return;
    const { title, body } = recapText(input.recap);
    await N.scheduleNotificationAsync({
      identifier: ID,
      content: { title, body, data: { kind: 'recap', week: input.recap.week } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: input.at },
    });
  } catch {
    // A nice-to-have: never break the app over it.
  }
}
