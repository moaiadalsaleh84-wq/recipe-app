/**
 * What has to happen outside the app when the timers change: which notifications to schedule
 * or cancel, which Live Activities to start, update or end. Pure (no native modules), so the
 * rules are unit-tested in Node; src/lib/timerAlerts.ts carries the plan out on the phone.
 */
import type { CookTimer } from './cookTimers';

export type AlertOp =
  | { kind: 'schedule'; timer: CookTimer } // the ringing series from timer.endsAt
  | { kind: 'cancel'; id: string } // remove the whole series, scheduled and delivered
  | { kind: 'activityStart'; timer: CookTimer }
  | { kind: 'activityUpdate'; timer: CookTimer }
  | { kind: 'activityEnd'; id: string };

/**
 * One notification is easy to miss on a locked phone, so it "rings": one at the end time, then every 5 seconds for a
 * minute. Each needs an identifier of its own (iOS keeps only one pending notification per identifier).
 */
export const RING_EVERY_MS = 5000;
export const RINGS = 12;

export const ringIds = (timerId: string) => Array.from({ length: RINGS }, (_, i) => (i ? `cook-timer-${timerId}-${i}` : `cook-timer-${timerId}`));
export const ringSeries = (timerId: string, endsAt: number) => ringIds(timerId).map((id, i) => ({ id, at: endsAt + i * RING_EVERY_MS }));

/** Timers whose time is up: opening the app ends their ringing series. Ones still counting keep theirs. */
export const endedTimers = (timers: CookTimer[], now: number) =>
  timers.filter((t) => t.status === 'ringing' || t.status === 'done' || (t.status === 'running' && t.endsAt != null && t.endsAt <= now));

/** The part of a timer the outside world shows. A change in any of these needs new alerts. */
const signature = (t: CookTimer) => `${t.status}|${t.endsAt ?? ''}|${t.remaining}`;

export function planAlerts(prev: CookTimer[], next: CookTimer[]): AlertOp[] {
  const ops: AlertOp[] = [];
  const before = new Map(prev.map((t) => [t.id, t]));
  const after = new Map(next.map((t) => [t.id, t]));

  for (const [id] of before) {
    if (!after.has(id)) {
      ops.push({ kind: 'cancel', id }, { kind: 'activityEnd', id });
    }
  }
  for (const [id, t] of after) {
    const old = before.get(id);
    if (old && signature(old) === signature(t)) continue;

    // Notifications: exactly one series pending while running.
    // Reaching 0:00 (running → ringing) cancels nothing: the series is firing right then,
    // and iOS may still be running the app for a few seconds after the screen locks, so a cancel
    // here could remove the alert the person needs. It's cleared when they stop it or open the app.
    if (t.status === 'running') ops.push({ kind: 'schedule', timer: t });
    else if (t.status === 'paused' || (t.status === 'done' && old?.status === 'ringing') || !old) ops.push({ kind: 'cancel', id });

    // Live Activity: shown while running, paused or ringing; ended once done.
    if (t.status === 'done') {
      if (old) ops.push({ kind: 'activityEnd', id });
    } else if (!old || old.status === 'done') {
      ops.push({ kind: 'activityStart', timer: t });
    } else {
      ops.push({ kind: 'activityUpdate', timer: t });
    }
  }
  return ops;
}
