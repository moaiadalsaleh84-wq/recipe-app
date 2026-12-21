import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Recipe } from '../src/data/mock.ts';
import { mondayOf, shownWeek, splitWeek, weekPlan, weeksInRow } from '../src/lib/dinnerPlan.ts';
import { addDays, dayKey, firstWeek, replan } from '../src/lib/firstWeek.ts';

const recipe = (id: string, minutes: number) => ({ id, title: id, minutes, category: 'Dinner', tags: [], ingredients: [], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 } }) as unknown as Recipe;
const saved = [recipe('a', 20), recipe('slow', 90), recipe('b', 30)];
// Monday 14 December 2026.
const base = { now: new Date(2026, 11, 14, 9), nights: 3, maxMinutes: 45, weekendsLonger: true, saved, cooked: [] as { recipeId: string; date: string }[] };

test('plans only the nights you asked for, only from saves, quick ones first; a long one only when nothing else is left', () => {
  const week = weekPlan(base);
  assert.deepEqual(week.map((d) => d.cooking), [true, false, true, false, true, false, false]);
  assert.deepEqual(week.map((d) => d.recipe?.id), ['a', undefined, 'b', undefined, 'slow', undefined, undefined]);
});

test('nothing saved: nothing planned', () => {
  assert.ok(weekPlan({ ...base, saved: [] }).every((d) => !d.recipe));
});

test('a long dish waits for the weekend, and the week is the same whichever day you look', () => {
  const week = weekPlan({ ...base, nights: 7 });
  assert.equal(week.find((d) => d.recipe?.id === 'slow')!.date.getDay(), 6);
  assert.deepEqual(weekPlan({ ...base, nights: 7, now: new Date(2026, 11, 19, 9) }), week);
});

test('what you cooked this week is shown, not planned again', () => {
  const week = weekPlan({ ...base, now: new Date(2026, 11, 16, 9), cooked: [{ recipeId: 'a', date: new Date(2026, 11, 14, 19).toISOString() }] });
  assert.equal(week[0].cooked, 'a');
  assert.equal(week[2].recipe?.id, 'b');
});

test('weeks in a row', () => {
  const on = (d: number) => new Date(2026, 11, d, 19).toISOString();
  const now = new Date(2026, 11, 18, 9);
  assert.deepEqual(weeksInRow([], now), { count: 0, thisWeek: false });
  assert.deepEqual(weeksInRow([on(1), on(8)], now), { count: 2, thisWeek: false });
  assert.deepEqual(weeksInRow([on(1), on(8), on(15)], now), { count: 3, thisWeek: true });
  assert.deepEqual(weeksInRow([on(1), on(15)], now), { count: 1, thisWeek: true });
});

test('an accepted dinner comes first on its night; saves fill the others', () => {
  const planned = { '2026-12-14': recipe('mine', 45) };
  const week = weekPlan({ ...base, planned });
  assert.deepEqual(week.map((d) => d.recipe?.id), ['mine', undefined, 'a', undefined, 'b', undefined, undefined]);
  assert.equal(weekPlan({ ...base, saved: [], planned })[0].recipe?.id, 'mine');
});

test('changing an answer picks the accepted week again, from today on', () => {
  const recipes = ['a', 'b', 'c', 'd'].map((id) => recipe(id, 20));
  const accepted = [{ date: '2026-12-21', recipeId: 'a' }];
  const answers = { nights: 3, maxMinutes: 45, weekendsLonger: false, diets: [], recipes };
  assert.deepEqual(replan(accepted, answers, new Date(2026, 11, 20, 9)).map((d) => d.date), ['2026-12-21', '2026-12-23', '2026-12-25']);
  assert.deepEqual(replan(accepted, answers, new Date(2026, 11, 28, 9)), accepted);
});

test('every planned night has a dinner and nothing repeats in a week, on any day you look', () => {
  const ours = Array.from({ length: 10 }, (_, i) => recipe(`r${i}`, i < 2 ? 15 : 40));
  const planned = { '2026-12-21': ours[9], '2026-12-22': ours[8] };
  for (let nights = 2; nights <= 7; nights++)
    for (const saved of [[], [ours[3]], [ours[9], recipe('mine', 90)]])
      for (const maxMinutes of [15, 45])
        for (let d = 14; d <= 27; d++) {
          const { days } = shownWeek({ ...base, nights, maxMinutes, saved, ours, planned, now: new Date(2026, 11, d, 9) });
          const ids = days.flatMap((x) => x.recipe?.id ?? []);
          assert.equal(ids.length, nights, `${nights} nights, ${saved.length} saves, ${maxMinutes} min, ${d} Dec`);
          assert.equal(new Set(ids).size, ids.length, 'a dish twice');
          assert.ok(days.every((x) => x.cooking === !!x.recipe));
        }
});

test('Today shows the same week Your week lists', () => {
  const ours = Array.from({ length: 10 }, (_, i) => recipe(`r${i}`, 20));
  for (let d = 14; d <= 27; d++) {
    const now = new Date(2026, 11, d, 9);
    const { days } = shownWeek({ ...base, saved: [], ours, now });
    const { top, rest } = splitWeek(days, now, false);
    assert.deepEqual([...(top ? [top] : []), ...rest].sort((a, b) => a.date.getTime() - b.date.getTime()), days);
  }
  // Sunday, nothing left this week: next week.
  assert.equal(shownWeek({ ...base, ours, now: new Date(2026, 11, 20, 9) }).next, true);
});

test('both screens read the one plan', () => {
  for (const file of ['app/(tabs)/index.tsx', 'app/your-week.tsx'])
    assert.match(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /use(Week|ComingDays)\(\)/, file);
  assert.match(readFileSync(new URL('../src/components/ReminderSync.tsx', import.meta.url), 'utf8'), /useComingDinners\(\)/);
});

test('a dinner cooked early is not planned again later that week', () => {
  const ours = ['x', 'y', 'z', 'w'].map((id) => recipe(id, 20));
  const week = weekPlan({ ...base, saved: [], ours, planned: { '2026-12-16': ours[0] }, cooked: [{ recipeId: 'x', date: new Date(2026, 11, 14, 19).toISOString() }] });
  assert.equal(week[0].cooked, 'x');
  assert.ok(week[2].recipe && week[2].recipe.id !== 'x');
});

test('search understands "chicken, 20 min"', async () => {
  const { searchWords, recipeMatches } = await import('../src/lib/recipeSearch.ts');
  const r = { ...recipe('Chicken bowl', 20), category: 'Dinner' } as Recipe;
  assert.ok(recipeMatches(r, searchWords('chicken, 20 min')));
  assert.ok(!recipeMatches(r, searchWords('chicken 15 minutes')));
});

test('"Add to plan" puts the recipe on that day, also a night off, and nowhere else that week', () => {
  const ours = ['x', 'y', 'z', 'w', 'v'].map((id) => recipe(id, 20));
  const planned = { '2026-12-14': ours[0] };
  // Tuesday is a night off with four nights.
  const week = weekPlan({ ...base, saved: [], ours, planned, picks: { '2026-12-15': ours[0] } });
  assert.equal(week[1].recipe?.id, 'x');
  assert.ok(week[1].cooking);
  assert.equal(week.filter((d) => d.recipe?.id === 'x').length, 1);
  assert.ok(week[0].recipe, 'Monday gets another dinner');
});

test('a new user starts with no history, notes or saves', () => {
  const store = readFileSync('src/state/store.tsx', 'utf8');
  const start = store.slice(store.indexOf('const initialSaved'), store.indexOf('const initialSaved') + 700);
  for (const empty of ['cooked: []', 'notes: {}', 'favorites: []', 'customRecipes: []', 'cookbooks: []', 'pantry: []']) assert.ok(start.includes(empty), empty);
});

test('a dish is never planned within 3 days of itself, also across Sunday and Monday, and never the day after it was cooked', async () => {
  const { datedOf } = await import('../src/lib/dinnerPlan.ts');
  const ours = ['p', 'q', 'r', 'sx', 't', 'u', 'v', 'w', 'x'].map((id) => recipe(id, 30));
  // Sunday 20 December: 'p' was cooked today.
  const now = new Date(2026, 11, 20, 9);
  const cooked = [{ recipeId: 'p', date: new Date(2026, 11, 20, 18).toISOString() }];
  const input = { ...base, now, nights: 7, saved: [recipe('p', 30), recipe('q', 30)], ours, cooked };
  const here = weekPlan(input);
  const next = weekPlan({ ...input, now: new Date(2026, 11, 21, 9), before: datedOf(here) });
  const all = [...here, ...next].filter((d) => d.recipe || d.cooked).map((d) => ({ at: Math.round(d.date.getTime() / 864e5), id: (d.recipe?.id ?? d.cooked)! }));
  assert.equal(next.filter((d) => d.cooking).length, 7);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i].id === all[j].id) assert.ok(all[j].at - all[i].at > 3, `${all[i].id} twice within 3 days`);
  assert.notEqual(next[0].recipe?.id, 'p');
});

test('search finds "chicken", "Chicken", "chicken 20 min" and "pasta" among all recipes', async () => {
  const { searchRecipes } = await import('../src/lib/recipeSearch.ts');
  const make = (title: string, minutes: number, ingredient: string) => ({ ...recipe(title, minutes), title, ingredients: [{ id: 'i', name: ingredient }] }) as unknown as Recipe;
  const all = [make('Butter Chicken', 45, 'Chicken thighs'), make('Chicken & Egg Ramen', 20, 'Ramen noodles'), make('Fresh Tomato Basil Pasta', 20, 'Spaghetti'), make('Double Smash Burger', 15, 'Beef mince')];
  const titles = (q: string) => searchRecipes(all, q).map((r) => r.title);
  assert.deepEqual(titles('chicken'), ['Butter Chicken', 'Chicken & Egg Ramen']);
  assert.deepEqual(titles('Chicken'), ['Butter Chicken', 'Chicken & Egg Ramen']);
  assert.deepEqual(titles('chicken 20 min'), ['Chicken & Egg Ramen']);
  assert.deepEqual(titles('chicken, 20 min'), ['Chicken & Egg Ramen']);
  assert.deepEqual(titles('pasta'), ['Fresh Tomato Basil Pasta']);
  assert.equal(titles('').length, 4);
});

test('search forgives small typos: "Chiken" finds chicken, "Pasat" finds pasta, but short or far-off words do not', async () => {
  const { searchRecipes, nearWord } = await import('../src/lib/recipeSearch.ts');
  const make = (title: string, minutes: number, ing: string) => ({ id: title, title, minutes, category: 'Dinner', ingredients: [{ name: ing }] }) as never;
  const all = [make('Butter Chicken', 45, 'Chicken thighs'), make('Creamy Pasta', 20, 'Penne'), make('Greek Salad', 10, 'Feta'), make('Ramen', 30, 'Noodles')];
  const ids = (q: string) => searchRecipes(all, q).map((r: { id: string }) => r.id);
  assert.deepEqual(ids('Chiken'), ['Butter Chicken']);
  assert.deepEqual(ids('chickn'), ['Butter Chicken']);
  assert.deepEqual(ids('Pasat'), ['Creamy Pasta']);
  assert.deepEqual(ids('chiken 20 min'), []);
  assert.deepEqual(ids('chiken 45 min'), ['Butter Chicken']);
  assert.deepEqual(ids('Noodels'), ['Ramen']);
  assert.deepEqual(ids('cat'), []);
  assert.equal(nearWord('chicken', 'chicken', 1), true);
  assert.equal(nearWord('salad', 'burger', 1), false);
});

test('the week you join: the plan cooks on the same nights as your first week, from any weekday', () => {
  const mk = (id: string) => ({ id, title: id, minutes: 20, category: 'Dinner', tags: [], ingredients: [{ name: 'tomato' }], nutrition: { calories: 500, protein: 20, carbs: 30, fat: 10 }, calories: 500, difficulty: 'Easy' }) as unknown as Recipe;
  const ours = 'abcdefghij'.split('').map(mk);
  for (let day = 21; day < 28; day++)
    for (let nights = 2; nights <= 7; nights++) {
      const now = new Date(2026, 11, day, 9);
      const week = firstWeek({ now, nights, maxMinutes: 45, weekendsLonger: true, recipes: ours, diets: [] });
      const planned = Object.fromEntries(week.flatMap((d) => (d.recipe ? [[dayKey(d.date), d.recipe]] : [])));
      const input = { now, nights, maxMinutes: 45, weekendsLonger: true, saved: [], cooked: [], planned, ours, firstNight: dayKey(now) };
      const seven = [...weekPlan(input), ...weekPlan({ ...input, now: addDays(mondayOf(now), 7) })].filter((d) => dayKey(d.date) >= dayKey(now) && dayKey(d.date) <= dayKey(addDays(now, 6)));
      assert.deepEqual(
        seven.filter((d) => d.recipe).map((d) => `${dayKey(d.date)} ${d.recipe!.id}`),
        week.filter((d) => d.recipe).map((d) => `${dayKey(d.date)} ${d.recipe!.id}`),
        `${day} Dec, ${nights} nights`,
      );
    }
});
