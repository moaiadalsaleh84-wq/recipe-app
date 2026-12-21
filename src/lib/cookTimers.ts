/**
 * Cook Mode timers, as plain data. No React, no native modules, so it's unit-tested in Node
 * (scripts/timers.test.ts).
 *
 * A timer is defined by when it ends (`endsAt`), not by counting seconds, so it stays correct
 * while the app is suspended or killed: on return we simply compare with the clock.
 */

export type TimerStatus = 'running' | 'paused' | 'ringing' | 'done';

export type CookTimer = {
  id: string;
  /** "18 minutes", as written in the step. */
  label: string;
  /** Which timer of its step this is ("0", "1", "oven"): with the recipe and step, what makes it unique. */
  slot?: string;
  /** Length in seconds now: "+1 min" makes it longer. */
  total: number;
  /** The step's own length in seconds. Never changes, so the label ("1 min timer") and Reset stay right. */
  base?: number;
  status: TimerStatus;
  /** When it reaches 0:00 (ms). Set while running. */
  endsAt: number | null;
  /** Seconds left, kept while paused. */
  remaining: number;
  /** Exact time left (ms), kept while paused, so resuming loses nothing. Older saves don't have it. */
  remainingMs?: number;
  /** When it reached 0:00 (ms). Set once ringing/done. */
  finishedAt: number | null;
  recipeId: string;
  recipeTitle: string;
  /** 1-based step it was started on. */
  step: number;
  /** Short text of that step, for the lock screen. */
  stepText: string;
};

export const MAX_TIMERS = 4;
/** Ring in the app only if it finished less than this long ago (otherwise it already rang as a notification). */
export const RING_IF_LATE_UNDER_MS = 60_000;

/**
 * Seconds left, always worked out from the end time (never by counting down), and never more than
 * the timer's length: a 20-minute timer shows 20:00, then 19:59, never 20:03.
 */
export const secondsLeft = (t: CookTimer, now: number) =>
  t.status === 'running' && t.endsAt != null
    ? Math.min(t.total, Math.max(0, Math.ceil((t.endsAt - now) / 1000)))
    : t.status === 'paused'
      ? Math.min(t.total, t.remaining)
      : 0;

/** The step's own length (older saves only have `total`). */
export const baseOf = (t: CookTimer) => t.base ?? t.total;

/** The timer for one spot: this recipe, this step, this timer of the step, with the length the step says. */
export const findTimer = (list: CookTimer[], at: { recipeId: string; step: number; slot: string; seconds: number }) =>
  list.find((t) => t.recipeId === at.recipeId && t.step === at.step && t.slot === at.slot && baseOf(t) === at.seconds);

/** True for a timer that was reset: back to its full length and waiting for Play. */
export const isReady = (t: CookTimer) => t.status === 'paused' && t.total === baseOf(t) && (t.remainingMs ?? t.remaining * 1000) >= t.total * 1000;

/** "4:05", "1:02:03". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export type StartInput = Pick<CookTimer, 'label' | 'total' | 'recipeId' | 'recipeTitle' | 'step' | 'stepText' | 'slot'>;

const newId = () => `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Starts a timer. The same timer (same recipe, step and slot) restarts instead of duplicating.
 * At MAX_TIMERS, the oldest finished one is replaced, else the oldest overall.
 */
export function start(list: CookTimer[], input: StartInput, now: number, id: string = newId()): CookTimer[] {
  // The end time is fixed right here, from the moment Play was pressed.
  const fresh: CookTimer = { ...input, base: input.total, id, status: 'running', endsAt: now + input.total * 1000, remaining: input.total, finishedAt: null };
  const same = list.find((t) => t.recipeId === input.recipeId && t.step === input.step && (t.slot ?? t.label) === (input.slot ?? input.label));
  if (same) return list.map((t) => (t === same ? { ...fresh, id: same.id } : t));
  let next = [...list];
  if (next.length >= MAX_TIMERS) {
    const victim = next.find((t) => t.status === 'done' || t.status === 'ringing') ?? next[0];
    next = next.filter((t) => t !== victim);
  }
  return [...next, fresh];
}

const update = (list: CookTimer[], id: string, fn: (t: CookTimer) => CookTimer) => list.map((t) => (t.id === id ? fn(t) : t));

export const pause = (list: CookTimer[], id: string, now: number) =>
  update(list, id, (t) => {
    if (t.status !== 'running' || t.endsAt == null) return t;
    const remainingMs = Math.min(t.total * 1000, Math.max(0, t.endsAt - now));
    return { ...t, status: 'paused', remaining: Math.ceil(remainingMs / 1000), remainingMs, endsAt: null };
  });

export const resume = (list: CookTimer[], id: string, now: number) =>
  update(list, id, (t) => {
    const ms = t.remainingMs ?? t.remaining * 1000;
    return t.status === 'paused' && ms > 0 ? { ...t, status: 'running', endsAt: now + ms } : t;
  });

/** Back to the full length, not running (Play starts it again). */
export const reset = (list: CookTimer[], id: string) =>
  update(list, id, (t) => ({ ...t, status: 'paused', endsAt: null, total: baseOf(t), remaining: baseOf(t), remainingMs: baseOf(t) * 1000, finishedAt: null }));

export const restart = (list: CookTimer[], id: string, now: number) =>
  update(list, id, (t) => ({ ...t, status: 'running', endsAt: now + baseOf(t) * 1000, total: baseOf(t), remaining: baseOf(t), remainingMs: undefined, finishedAt: null }));

/**
 * "+1 min": adds time to a timer. Running or paused, it simply gets longer; one that already rang
 * starts again with just the extra time.
 */
export const addTime = (list: CookTimer[], id: string, seconds: number, now: number) =>
  update(list, id, (t) => {
    if (t.status === 'running' && t.endsAt != null) return { ...t, endsAt: t.endsAt + seconds * 1000, total: t.total + seconds };
    if (t.status === 'paused') {
      const ms = (t.remainingMs ?? t.remaining * 1000) + seconds * 1000;
      return { ...t, remaining: Math.ceil(ms / 1000), remainingMs: ms, total: t.total + seconds };
    }
    return { ...t, status: 'running', endsAt: now + seconds * 1000, total: seconds, remaining: seconds, remainingMs: undefined, finishedAt: null };
  });

/** Stop a ringing timer, or cancel a running/paused one. Either way it's removed. */
export const stop = (list: CookTimer[], id: string) => list.filter((t) => t.id !== id);

/**
 * Leaving Cook mode: nothing keeps ringing (any recipe's), and this recipe's timers that aren't counting
 * (paused, reset, done) are forgotten, so the next cook starts every step at its own time. Running ones carry on.
 */
export const clearIdle = (list: CookTimer[], recipeId: string) => {
  const next = list.filter((t) => t.status === 'running' || (t.status !== 'ringing' && t.recipeId !== recipeId));
  return next.length === list.length ? list : next;
};

/** Timers still counting for other dishes: asked about when you start cooking something else. */
export const runningElsewhere = (list: CookTimer[], recipeId: string) => list.filter((t) => t.status === 'running' && t.recipeId !== recipeId);

/** Silence a ringing timer but keep it listed as done (e.g. the alarm timed out). */
export const silence = (list: CookTimer[], id: string) => update(list, id, (t) => (t.status === 'ringing' ? { ...t, status: 'done' } : t));

/**
 * Moves time forward: running timers past their end start ringing.
 * Returns which ones finished now and whether each should ring in the app (not if it finished
 * long ago, e.g. while the app was closed; the notification already rang then).
 */
export function tick(list: CookTimer[], now: number): { list: CookTimer[]; finished: { id: string; ring: boolean }[] } {
  const finished: { id: string; ring: boolean }[] = [];
  const next = list.map((t) => {
    if (t.status !== 'running' || t.endsAt == null || t.endsAt > now) return t;
    const late = now - t.endsAt;
    const ring = late < RING_IF_LATE_UNDER_MS;
    finished.push({ id: t.id, ring });
    return { ...t, status: ring ? ('ringing' as const) : ('done' as const), remaining: 0, finishedAt: t.endsAt, endsAt: null };
  });
  return { list: finished.length ? next : list, finished };
}

/** Saved timers from storage, validated (a bad save never crashes Cook Mode). */
export function restore(raw: unknown, now: number): CookTimer[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.filter(
    (t): t is CookTimer =>
      !!t && typeof t === 'object' && typeof t.id === 'string' && typeof t.total === 'number' && ['running', 'paused', 'ringing', 'done'].includes(t.status),
  );
  // Ringing timers from a previous run don't ring again: the notification did that.
  const quiet = ok.map((t) => (t.status === 'ringing' ? { ...t, status: 'done' as const } : t));
  return tick(quiet.slice(-MAX_TIMERS), now).list;
}

/** Timers older than a few hours are forgotten. */
export const prune = (list: CookTimer[], now: number) =>
  list.filter((t) => !(t.status === 'done' && t.finishedAt != null && now - t.finishedAt > 3 * 3600_000));
