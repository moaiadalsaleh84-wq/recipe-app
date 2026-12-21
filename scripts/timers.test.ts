import { findTimers } from '../src/lib/timers.ts';
/**
 * Timer logic tests: start, pause, resume, stop, restart, several timers, app killed.
 * Run: node --test scripts/timers.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_TIMERS, addTime, clearIdle, clock, findTimer, isReady, pause, prune, reset, restart, restore, resume, runningElsewhere, secondsLeft, silence, start, stop, tick, type CookTimer, type StartInput } from '../src/lib/cookTimers.ts';
import { endedTimers, planAlerts, ringIds, ringSeries, ringStarts } from '../src/lib/timerPlan.ts';

const T0 = 1_800_000_000_000;
const pasta: StartInput = { label: '10 minutes', total: 600, recipeId: 'penne', recipeTitle: 'Penne', step: 2, stepText: 'Boil the pasta' };
const sauce: StartInput = { ...pasta, label: '5 minutes', total: 300, step: 3, stepText: 'Simmer the sauce' };
const kinds = (ops: ReturnType<typeof planAlerts>) => ops.map((o) => o.kind).sort();

test('start: counts down from the end time, not from ticks', () => {
  const l = start([], pasta, T0, 'a');
  assert.equal(l[0].status, 'running');
  assert.equal(l[0].endsAt, T0 + 600_000);
  assert.equal(secondsLeft(l[0], T0 + 61_000), 539);
  assert.equal(clock(539), '8:59');
  assert.equal(clock(3723), '1:02:03');
});

test('pause keeps the remaining time; resume sets a new end time', () => {
  let l = start([], pasta, T0, 'a');
  l = pause(l, 'a', T0 + 100_000);
  assert.equal(l[0].status, 'paused');
  assert.equal(l[0].remaining, 500);
  assert.equal(l[0].endsAt, null);
  // An hour on the counter while paused changes nothing.
  assert.equal(secondsLeft(l[0], T0 + 3_600_000), 500);
  l = resume(l, 'a', T0 + 3_600_000);
  assert.equal(l[0].endsAt, T0 + 3_600_000 + 500_000);
  // Resuming a running timer, or pausing a paused one, does nothing.
  assert.deepEqual(resume(l, 'a', T0), l);
  assert.deepEqual(pause(pause(l, 'a', T0 + 3_700_000), 'a', T0 + 3_800_000)[0].remaining, 400);
});

test('restart from running, paused or ringing goes back to the full time', () => {
  let l = start([], pasta, T0, 'a');
  l = tick(l, T0 + 600_000).list;
  assert.equal(l[0].status, 'ringing');
  l = restart(l, 'a', T0 + 700_000);
  assert.equal(l[0].status, 'running');
  assert.equal(l[0].endsAt, T0 + 700_000 + 600_000);
  assert.equal(l[0].finishedAt, null);
});

test('stop removes the timer; silence keeps it as done', () => {
  let l = start(start([], pasta, T0, 'a'), sauce, T0, 'b');
  assert.equal(stop(l, 'a').length, 1);
  l = tick(l, T0 + 300_000).list;
  assert.equal(silence(l, 'b').find((t) => t.id === 'b')!.status, 'done');
});

test('several timers run independently and finish in order', () => {
  let l = start(start([], pasta, T0, 'a'), sauce, T0 + 1_000, 'b');
  let r = tick(l, T0 + 301_000);
  assert.deepEqual(r.finished, [{ id: 'b', ring: true }]);
  l = r.list;
  assert.equal(l.find((t) => t.id === 'a')!.status, 'running');
  r = tick(l, T0 + 600_000);
  assert.deepEqual(r.finished, [{ id: 'a', ring: true }]);
  // Ticking again finishes nothing new.
  assert.deepEqual(tick(r.list, T0 + 700_000).finished, []);
});

test('the same timer restarts instead of duplicating; a 5th replaces a finished one', () => {
  let l = start([], pasta, T0, 'a');
  l = start(l, pasta, T0 + 5_000, 'ignored');
  assert.equal(l.length, 1);
  assert.equal(l[0].id, 'a');
  assert.equal(l[0].endsAt, T0 + 5_000 + 600_000);
  for (let i = 0; i < MAX_TIMERS - 1; i++) l = start(l, { ...pasta, step: 10 + i, total: 60 }, T0, `x${i}`);
  l = tick(l, T0 + 61_000).list; // the x timers finish
  l = start(l, { ...pasta, step: 99 }, T0 + 62_000, 'new');
  assert.equal(l.length, MAX_TIMERS);
  assert.ok(l.some((t) => t.id === 'new'));
  assert.ok(l.some((t) => t.id === 'a'), 'the running timer is kept');
});

test('app killed: restore from storage; a timer that ended while closed is done, not ringing again', () => {
  const saved = JSON.parse(JSON.stringify(start(start([], pasta, T0, 'a'), sauce, T0, 'b')));
  // Reopened 6 minutes later: sauce (5 min) ended a minute ago, pasta still running.
  const l = restore(saved, T0 + 360_000);
  assert.equal(l.find((t) => t.id === 'b')!.status, 'done');
  assert.equal(l.find((t) => t.id === 'a')!.status, 'running');
  assert.equal(secondsLeft(l.find((t) => t.id === 'a')!, T0 + 360_000), 240);
  // Reopened just after the end: it still rings in the app.
  const soon = restore(saved, T0 + 300_000 + 5_000);
  assert.equal(soon.find((t) => t.id === 'b')!.status, 'ringing');
  // A ringing timer from a previous run doesn't ring again.
  const ringingSaved = JSON.parse(JSON.stringify(tick(start([], sauce, T0, 'b'), T0 + 300_000).list));
  assert.equal(restore(ringingSaved, T0 + 301_000)[0].status, 'done');
});

test('restore ignores garbage', () => {
  assert.deepEqual(restore(null, T0), []);
  assert.deepEqual(restore('nope', T0), []);
  assert.deepEqual(restore([{ id: 1 }, { foo: 'bar' }], T0), []);
});

test('old finished timers are pruned after 3 hours', () => {
  const l = tick(start([], sauce, T0, 'b'), T0 + 300_000).list.map((t) => ({ ...t, status: 'done' as const }));
  assert.equal(prune(l, T0 + 300_000 + 3_600_000).length, 1);
  assert.equal(prune(l, T0 + 300_000 + 4 * 3_600_000).length, 0);
});

/* ---------------- alert plan ---------------- */

test('plan: start schedules a notification and starts a Live Activity', () => {
  const l = start([], pasta, T0, 'a');
  assert.deepEqual(kinds(planAlerts([], l)), ['activityStart', 'schedule']);
});

test('plan: pause cancels the notification and updates the activity; resume reschedules', () => {
  const a = start([], pasta, T0, 'a');
  const p = pause(a, 'a', T0 + 1000);
  assert.deepEqual(kinds(planAlerts(a, p)), ['activityUpdate', 'cancel']);
  const r = resume(p, 'a', T0 + 5000);
  const ops = planAlerts(p, r);
  assert.deepEqual(kinds(ops), ['activityUpdate', 'schedule']);
  const sched = ops.find((o) => o.kind === 'schedule') as { timer: CookTimer };
  assert.equal(sched.timer.endsAt, T0 + 5000 + 599_000);
});

test('plan: restart reschedules (one notification, new time); stop cancels and ends', () => {
  const a = start([], pasta, T0, 'a');
  const r = restart(a, 'a', T0 + 60_000);
  assert.deepEqual(kinds(planAlerts(a, r)), ['activityUpdate', 'schedule']);
  assert.deepEqual(kinds(planAlerts(r, stop(r, 'a'))), ['activityEnd', 'cancel']);
});

test('plan: finishing updates the activity to the alarm state; silencing ends it and clears the notification', () => {
  const a = start([], pasta, T0, 'a');
  const ringing = tick(a, T0 + 600_000).list;
  // Not cancelled at 0:00: the notification is firing right then (see timerPlan.ts).
  assert.deepEqual(kinds(planAlerts(a, ringing)), ['activityUpdate']);
  assert.deepEqual(kinds(planAlerts(ringing, silence(ringing, 'a'))), ['activityEnd', 'cancel']);
  assert.deepEqual(kinds(planAlerts(ringing, stop(ringing, 'a'))), ['activityEnd', 'cancel']);
});

test('plan: nothing changes, nothing happens', () => {
  const a = start([], pasta, T0, 'a');
  assert.deepEqual(planAlerts(a, a), []);
  assert.deepEqual(planAlerts(a, tick(a, T0 + 1000).list), []);
});

test('plan: two timers are handled separately', () => {
  const a = start([], pasta, T0, 'a');
  const ab = start(a, sauce, T0, 'b');
  const ops = planAlerts(a, ab);
  assert.ok(ops.every((o) => ('timer' in o ? o.timer.id : o.id) === 'b'));
  assert.deepEqual(kinds(planAlerts(ab, stop(ab, 'a'))), ['activityEnd', 'cancel']);
});

test('each step has its own timer: the same "1 min" label on two steps never shares a time', () => {
  const one: StartInput = { ...pasta, label: '1 min', total: 60, step: 2, slot: '0' };
  let l = start([], one, T0, 'a');
  l = addTime(addTime(l, 'a', 60, T0), 'a', 60, T0);
  assert.equal(secondsLeft(l[0], T0), 180);
  // Step 3's own "1 min" timer hasn't been started: nothing to show but its own 1:00.
  assert.equal(findTimer(l, { recipeId: 'penne', step: 3, slot: '0', seconds: 60 }), undefined);
  l = start(l, { ...one, step: 3 }, T0, 'b');
  assert.equal(secondsLeft(findTimer(l, { recipeId: 'penne', step: 3, slot: '0', seconds: 60 })!, T0), 60);
  assert.equal(secondsLeft(findTimer(l, { recipeId: 'penne', step: 2, slot: '0', seconds: 60 })!, T0), 180);
  // Two timers on one step are separate too.
  assert.equal(start(l, { ...one, slot: '1' }, T0, 'c').length, 3);
});

test('+1 min never changes the original length: Reset and restart go back to it', () => {
  let l = start([], { ...pasta, total: 60, slot: '0' }, T0, 'a');
  for (let i = 0; i < 13; i++) l = addTime(l, 'a', 60, T0);
  assert.equal(secondsLeft(l[0], T0), 14 * 60);
  assert.equal(l[0].base, 60);
  assert.equal(isReady(pause(l, 'a', T0)[0]), false);
  const back = reset(l, 'a');
  assert.equal(secondsLeft(back[0], T0), 60);
  assert.equal(isReady(back[0]), true);
  assert.equal(secondsLeft(restart(l, 'a', T0)[0], T0), 60);
});

test('leaving Cook mode forgets paused timers of that recipe; running ones carry on', () => {
  let l = start(start([], { ...pasta, slot: '0' }, T0, 'a'), { ...sauce, slot: '0' }, T0, 'b');
  l = pause(l, 'a', T0 + 1000);
  assert.deepEqual(clearIdle(l, 'penne').map((t) => t.id), ['b']);
  assert.equal(clearIdle(l, 'other'), l);
});

test('leaving Cook mode never leaves an alarm ringing, not even another recipe’s', () => {
  const l = tick(start(start([], { ...pasta, slot: '0' }, T0, 'a'), { ...sauce, recipeId: 'soup', slot: '0' }, T0, 'b'), T0 + 301_000).list;
  assert.equal(l.find((t) => t.id === 'b')!.status, 'ringing');
  assert.deepEqual(clearIdle(l, 'penne').map((t) => t.id), ['a']);
});

test('reset ends the ringing', () => {
  const rung = tick(start([], pasta, T0, 'a'), T0 + 600_000).list;
  assert.equal(reset(rung, 'a')[0].status, 'paused');
});

test('starting another dish asks only about timers still counting for other dishes', () => {
  let l = start(start([], pasta, T0, 'a'), { ...sauce, recipeId: 'soup' }, T0, 'b');
  assert.deepEqual(runningElsewhere(l, 'soup').map((t) => t.id), ['a']);
  l = pause(l, 'a', T0 + 1000);
  assert.deepEqual(runningElsewhere(l, 'soup'), []);
});

test('the locked-phone notification: scheduled on start, cancelled on Stop, Reset, Next step and leaving', () => {
  const running = start([], pasta, T0, 'a');
  assert.ok(planAlerts([], running).some((o) => o.kind === 'schedule'));
  const cancels = (before: typeof running, after: typeof running) => planAlerts(before, after).some((o) => o.kind === 'cancel' && o.id === 'a');
  assert.ok(cancels(running, stop(running, 'a')));
  assert.ok(cancels(running, reset(running, 'a')));
  // Next step and leaving Cook mode drop a timer that has rung…
  const rung = tick(running, T0 + 600_000).list;
  assert.ok(cancels(rung, stop(rung, 'a')));
  assert.ok(cancels(rung, clearIdle(rung, 'penne')));
  // …while one still counting keeps its notification, so the locked phone rings.
  assert.equal(clearIdle(running, 'penne'), running);
});

test('the ringing series: at the end, then every 5 seconds for a minute, each with its own identifier', () => {
  const rings = ringSeries('a', T0 + 600_000);
  assert.equal(rings.length, 12);
  assert.deepEqual(rings.map((r) => (r.at - (T0 + 600_000)) / 1000), [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  assert.equal(new Set(rings.map((r) => r.id)).size, 12);
  assert.ok(4 * rings.length + 8 <= 64, 'four timers and the dinner ideas fit in what iOS keeps pending');
});

test('two timers ending close together still ring 5 seconds apart, never 2 or 3', () => {
  const one = start([], pasta, T0, 'a');
  const two = start(one, { ...pasta, step: 3, slot: '1' }, T0 + 2500, 'b');
  const starts = ringStarts(two);
  assert.equal(starts.get('a'), T0 + 600_000);
  assert.equal(starts.get('b'), T0 + 605_000); // on the same beat, not 2.5 seconds off it
  const times = [...new Set(two.flatMap((t) => ringSeries(t.id, starts.get(t.id)!).map((r) => r.at)))].sort((x, y) => x - y);
  assert.ok(times.every((t, i) => !i || t - times[i - 1] === 5000));
  // Far apart, each rings right at its end; and when the first is stopped, the second goes back to its own time.
  assert.equal(ringStarts(start(one, { ...pasta, step: 3, slot: '1' }, T0 + 120_000, 'b')).get('b'), T0 + 720_000);
  const moved = planAlerts(two, stop(two, 'a')).find((o) => o.kind === 'schedule');
  assert.ok(moved?.kind === 'schedule' && moved.from === T0 + 602_500);
});

test('every way of ending a timer cancels its whole series', () => {
  type List = ReturnType<typeof start>;
  /** What the phone has pending after these changes. */
  const pendingAfter = (...states: List[]) => {
    const pending = new Set<string>();
    let before: List = [];
    for (const after of states) {
      for (const op of planAlerts(before, after)) {
        if (op.kind === 'cancel') ringIds(op.id).forEach((id) => pending.delete(id));
        if (op.kind === 'schedule') ringSeries(op.timer.id, op.from).forEach((r) => pending.add(r.id));
      }
      before = after;
    }
    return pending.size;
  };
  const running = start([], pasta, T0, 'a');
  const rung = tick(running, T0 + 600_000).list;
  assert.equal(pendingAfter(running), 12);
  assert.equal(pendingAfter(running, rung), 12); // still ringing on a locked phone
  assert.equal(pendingAfter(running, stop(running, 'a')), 0); // Stop
  assert.equal(pendingAfter(running, reset(running, 'a')), 0); // Reset
  assert.equal(pendingAfter(running, rung, stop(rung, 'a')), 0); // Stop, and Next step
  assert.equal(pendingAfter(running, rung, reset(rung, 'a')), 0);
  assert.equal(pendingAfter(running, rung, clearIdle(rung, 'penne')), 0); // leaving Cook mode
  // Opening the app (or tapping a notification): every timer whose time is up, never one still counting.
  assert.deepEqual(endedTimers(running, T0 + 1000), []);
  assert.deepEqual(endedTimers(running, T0 + 601_000).map((t) => t.id), ['a']);
  assert.deepEqual(endedTimers(rung, T0 + 601_000).map((t) => t.id), ['a']);
});

test('every time in words gets a timer', () => {
  const of = (s: string) => findTimers(s).map((t) => t.seconds);
  assert.deepEqual(of('Cook gently for 10 more minutes. Serve with rice.'), [600]);
  assert.deepEqual(of('Boil the eggs for 6 and a half minutes.'), [390]);
  assert.deepEqual(of('Stir for a minute.'), [60]);
  assert.deepEqual(of('Leave for half an hour.'), [1800]);
  assert.deepEqual(of('Bake for another 5 minutes, then a second time.'), [300]);
});
