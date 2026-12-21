/** Every time of day the app shows goes through here, so it always follows the phone's own 12 or 24 hour setting. */
import { getCalendars } from 'expo-localization';
import { clock, formatTime } from './dinnerTime';

export const showTime = (hhmm: string) => formatTime(hhmm, getCalendars()[0]?.uses24hourClock ?? true);
export const showDate = (d: Date) => showTime(clock(d.getHours() * 60 + d.getMinutes()));
