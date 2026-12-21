/**
 * What has to happen outside the app when the timers change: which notifications to schedule
 * or cancel, which Live Activities to start, update or end. Pure (no native modules), so the
 * rules are unit-tested in Node; src/lib/timerAlerts.ts carries the plan out on the phone.
 */
import type { CookTimer } from './cookTimers';

export type AlertOp =
  | { kind: 'schedule'; timer: CookTimer; from: number } // the ringing series, starting at `from`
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
export const ringSeries = (timerId: string, from: number) => ringIds(timerId).map((id, i) => ({ id, at: from + i * RING_EVERY_MS }));

/**
 * When each counting timer's series begins. On its own that's its end time. Where it would overlap another timer's
 * ringing, it waits (less than 5 seconds) for that one's beat: two series side by side would ring every 2 or 3 seconds.
 */
export function ringStarts(timers: CookTimer[]) {
  const window = RINGS * RING_EVERY_MS;
  const placed: number[] = [];
  const out = new Map<string, number>();
  const ends = timers.flatMap((t) => {
    const at = t.status === 'running' ? t.endsAt : t.status === 'ringing' ? t.finishedAt : null;
    return at == null ? [] : [{ t, at }];
  });
  for (const { t, at } of ends.sort((a, b) => a.at - b.at)) {
    const other = placed.find((p) => Math.abs(p - at) < window);
    const from = other === undefined ? at : other + Math.ceil((at - other) / RING_EVERY_MS) * RING_EVERY_MS;
    placed.push(from);
    out.set(t.id, from);
  }
  return out;
}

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
  const beat = ringStarts(prev);
  const starts = ringStarts(next);
  for (const [id, t] of after) {
    const old = before.get(id);
    if (old && signature(old) === signature(t)) {
      // Another timer came or went and moved this one's beat: ring on the new one.
      if (t.status === 'running' && beat.get(id) !== starts.get(id)) ops.push({ kind: 'schedule', timer: t, from: starts.get(id)! });
      continue;
    }

    // Notifications: exactly one series pending while running.
    // Reaching 0:00 (running → ringing) cancels nothing: the series is firing right then,
    // and iOS may still be running the app for a few seconds after the screen locks, so a cancel
    // here could remove the alert the person needs. It's cleared when they stop it or open the app.
    if (t.status === 'running') ops.push({ kind: 'schedule', timer: t, from: starts.get(id) ?? t.endsAt! });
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
