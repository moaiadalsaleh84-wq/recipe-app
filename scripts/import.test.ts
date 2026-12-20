import { aiError } from '../supabase/functions/import-recipe/lib/extract.ts';
/**
 * Offline tests for the import backend: parsing, grounding, limits and the request handler.
 * Run: node --test scripts/import.test.ts
 *
 * Pages here are trimmed copies of the markup patterns real sites use (WordPress Recipe
 * Maker @graph, Dotdash-style arrays, HowToSection, entity-encoded strings). For tests
 * against live sites, use scripts/test-import.ts.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NUTRITION_RULES, fromAi, nutritionFromAi, type AiCaller } from '../supabase/functions/import-recipe/lib/extract.ts';
import { handle, type Deps } from '../supabase/functions/import-recipe/lib/handler.ts';
import { assertPublicUrl } from '../supabase/functions/import-recipe/lib/http.ts';
import { isGrounded, normalize, parseLine } from '../supabase/functions/import-recipe/lib/ingredients.ts';
import { isoMinutes, recipeFromHtml, yieldNumber } from '../supabase/functions/import-recipe/lib/jsonld.ts';
import { MemoryCache, MemoryLimiter, pickServerKey, serverHeaders } from '../supabase/functions/import-recipe/lib/limits.ts';
import { findUrl, instagramCaption, tikTokDescription, tikTokFallback, youTubeDescription } from '../supabase/functions/import-recipe/lib/sources.ts';
import type { ImportResponse, SourceMaterial } from '../supabase/functions/import-recipe/lib/types.ts';

/* ---------------- fixtures ---------------- */

const WPRM = `<!doctype html><html><head><title>Easy Lemon Garlic Pasta | Some Blog</title>
<meta property="og:image" content="https://blog.example.com/pasta.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"Some Blog"},
{"@type":"Article","headline":"Easy Lemon Garlic Pasta"},
{"@type":"Recipe","name":"Easy Lemon Garlic Pasta","recipeYield":["4","4 servings"],"prepTime":"PT10M","cookTime":"PT15M","totalTime":"PT25M",
"recipeCategory":["Dinner"],"keywords":"pasta, vegetarian, quick",
"image":["https://blog.example.com/pasta-1x1.jpg"],
"recipeIngredient":["400 g spaghetti","3 tablespoons olive oil","4 cloves garlic, thinly sliced","1 lemon, zest and juice","50 g parmesan, grated","Salt and pepper to taste"],
"recipeInstructions":[{"@type":"HowToStep","text":"Cook the spaghetti in salted water until al dente."},{"@type":"HowToStep","text":"Fry the garlic in olive oil for 1 minute."},{"@type":"HowToStep","text":"Toss the pasta with garlic oil, lemon and parmesan."}],
"nutrition":{"@type":"NutritionInformation","calories":"520 kcal","proteinContent":"17 g","carbohydrateContent":"76 g","fatContent":"16 g"}}]}</script>
</head><body><article><h1>Easy Lemon Garlic Pasta</h1><p>Long story about Italy…</p></article></body></html>`;

const SECTIONS = `<html><head><script type="application/ld+json">[{"@context":"http://schema.org","@type":["Recipe"],"name":"Mac &amp; Cheese",
"recipeYield":"Makes 6","totalTime":"PT1H5M",
"recipeIngredient":["2 &frac12; cups elbow macaroni","&frac14; cup butter","3 cups milk","2 cups shredded cheddar"],
"recipeInstructions":[{"@type":"HowToSection","name":"Pasta","itemListElement":[{"@type":"HowToStep","text":"Boil the macaroni for 8 minutes."}]},
{"@type":"HowToSection","name":"Sauce","itemListElement":[{"@type":"HowToStep","text":"Melt the butter, whisk in the milk."},{"@type":"HowToStep","text":"Stir in cheddar and the pasta."}]}]}]</script></head><body></body></html>`;

const NO_JSONLD = `<html><head><title>Grandma's Pancakes</title></head><body><header>Menu</header><main><h1>Grandma's Pancakes</h1>
<h2>Ingredients</h2><ul><li>200 g flour</li><li>2 eggs</li><li>300 ml milk</li><li>1 tbsp sugar</li></ul>
<h2>Method</h2><ol><li>Whisk everything together.</li><li>Fry ladlefuls in a hot pan, 2 minutes each side.</li></ol></main><footer>© 2026</footer></body></html>`;

const YT_PAGE = `<html><script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc123def45","shortDescription":"My best chili!\\n\\nIngredients:\\n500g beef mince\\n1 onion, diced\\n2 cans kidney beans\\n1 tbsp chili powder\\n\\nBrown the beef, add onion, beans and spices. Simmer 30 minutes."}};</script></html>`;
const YT_PAGE_EMPTY = `<html><script>var ytInitialPlayerResponse = {"videoDetails":{"shortDescription":"Subscribe for more!"}};</script></html>`;

const IG_PAGE = `<html><head><title>Instagram</title><meta property="og:description" content="12,345 likes, 210 comments - cook.with.sam on May 1, 2026: &quot;Crispy chickpea bowl 🥗 You need: 1 can chickpeas, 1 tbsp olive oil, 1 tsp paprika, 2 cups spinach. Roast chickpeas with oil and paprika at 200C for 25 min, serve on spinach.&quot;."><meta property="og:image" content="https://cdn.example.com/ig.jpg"></head></html>`;
const IG_LOGIN = `<html><head><title>Login • Instagram</title></head><body>Log in to see photos</body></html>`;

const TIKTOK_OEMBED = JSON.stringify({ title: 'Viral feta pasta! 1 block feta, 500g cherry tomatoes, 3 tbsp olive oil, 2 garlic cloves, 300g pasta. Bake feta and tomatoes 35 min at 200C, stir in pasta #pasta #fyp', author_name: 'chef', thumbnail_url: 'https://p16.example.com/t.jpg' });
const TIKTOK_EMPTY = JSON.stringify({ title: 'wait for it 😂 #food', author_name: 'x' });

function fakeFetch(routes: Record<string, { status?: number; body: string; headers?: Record<string, string> }>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) return new Response('not found', { status: 404 });
    const r = routes[key];
    return new Response(r.body, { status: r.status ?? 200, headers: r.headers ?? { 'content-type': 'text/html' } });
  }) as typeof fetch;
}

function deps(over: Partial<Deps> = {}): Deps {
  return { ai: null, limiter: new MemoryLimiter(), cache: new MemoryCache(), salt: 'test', ...over };
}

async function post(d: Deps, body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; json: ImportResponse }> {
  const res = await handle(
    new Request('http://localhost/import-recipe', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-install-id': 'test-install-0000000001', ...headers } }),
    d,
  );
  return { status: res.status, json: (await res.json()) as ImportResponse };
}

/* ---------------- parsing ---------------- */

test('JSON-LD in a WordPress @graph is found and normalized', () => {
  const r = recipeFromHtml(WPRM)!;
  assert.equal(r.title, 'Easy Lemon Garlic Pasta');
  assert.equal(r.servings, 4);
  assert.equal(r.minutes, 25);
  assert.equal(r.ingredients.length, 6);
  assert.equal(r.steps.length, 3);
  assert.equal(r.imageUrl, 'https://blog.example.com/pasta-1x1.jpg');
  assert.deepEqual(r.nutrition, { calories: 520, protein: 17, carbs: 76, fat: 16 });
});

test('HowToSection steps, entities and "Makes 6" yield', () => {
  const r = recipeFromHtml(SECTIONS)!;
  assert.equal(r.title, 'Mac & Cheese');
  assert.equal(r.servings, 6);
  assert.equal(r.minutes, 65);
  assert.deepEqual(r.ingredients.slice(0, 2), ['2 ½ cups elbow macaroni', '¼ cup butter']);
  assert.equal(r.steps.length, 3);
});

test('pages without JSON-LD return null', () => assert.equal(recipeFromHtml(NO_JSONLD), null));

test('durations and yields', () => {
  assert.equal(isoMinutes('PT1H30M'), 90);
  assert.equal(isoMinutes('P0DT0H45M'), 45);
  assert.equal(isoMinutes('nonsense'), null);
  assert.equal(yieldNumber(['8', '8 slices']), 8);
  assert.equal(yieldNumber('Serves 2-3'), 2);
});

test('ingredient lines', () => {
  assert.deepEqual(parseLine('1 ½ cups (200 g) flour, sifted'), { amount: 1.5, unit: 'cup', name: 'flour, sifted', original: '1 ½ cups (200 g) flour, sifted' });
  assert.equal(parseLine('2-3 cloves garlic').amount, 2);
  assert.equal(parseLine('2-3 cloves garlic').unit, 'clove');
  assert.equal(parseLine('Salt to taste').amount, null);
  assert.equal(parseLine('3 eggs').unit, '');
  assert.equal(parseLine('1/2 tsp salt').amount, 0.5);
});

test('YouTube description, Instagram caption and URL finding', () => {
  assert.match(youTubeDescription(YT_PAGE)!, /500g beef mince/);
  assert.equal(instagramCaption('5 likes, 1 comments - a on May 1: "Hello there"'), 'Hello there');
  assert.equal(findUrl('Look at this!! https://www.tiktok.com/@a/video/123?lang=en.'), 'https://www.tiktok.com/@a/video/123?lang=en');
  assert.equal(findUrl('www.bbcgoodfood.com/recipes/x'), 'https://www.bbcgoodfood.com/recipes/x');
  assert.equal(findUrl('just some words'), null);
});

test('private and odd URLs are refused (SSRF)', () => {
  for (const u of ['http://localhost/x', 'http://127.0.0.1/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://169.254.169.254/latest/meta-data', 'http://[::1]/', 'ftp://example.com/x', 'http://example.com:8080/', 'http://user:pw@example.com/', 'http://printer.local/']) {
    assert.throws(() => assertPublicUrl(u), Error, u);
  }
  assert.ok(assertPublicUrl('https://www.bbcgoodfood.com/recipes/x'));
});

/* ---------------- grounding ---------------- */

test('grounding keeps source ingredients and drops invented ones', () => {
  const src = normalize('You need: 2 cans kidney beans, 1 onion, diced and 500g beef mince');
  assert.ok(isGrounded({ name: 'kidney beans', original: '2 cans kidney beans' }, src));
  assert.ok(isGrounded({ name: 'onions', original: '1 onion' }, src));
  assert.ok(!isGrounded({ name: 'sour cream', original: '100 ml sour cream' }, src));
  const material: SourceMaterial = { kind: 'text', url: null, host: null, title: null, text: '2 eggs, 100 g flour. Mix and fry.', imageUrl: null, structured: null };
  const out = fromAi(
    {
      is_recipe: true, title: 'Pancakes', servings: 2, total_minutes: 10, category: 'Breakfast', tags: ['Vegetarian'],
      ingredients: [{ original: '2 eggs', amount: 2, unit: '', name: 'eggs' }, { original: '100 g flour', amount: 100, unit: 'g', name: 'flour' }, { original: '50 g butter', amount: 50, unit: 'g', name: 'butter' }],
      steps: ['Mix.', 'Fry.'], nutrition_per_serving: { available: true, calories: 300, protein_g: 12, carbs_g: 38, fat_g: 10, from_source: false },
    },
    material,
  );
  assert.deepEqual(out.recipe.ingredients.map((i) => i.name), ['eggs', 'flour']);
  assert.deepEqual(out.dropped, ['butter']);
  assert.equal(out.recipe.nutrition?.basis, 'ai');
});

test('an empty caption never loses the main ingredients the steps use (Crispy Butter Chicken Tacos)', () => {
  const material: SourceMaterial = { kind: 'tiktok', url: 'https://www.tiktok.com/@a/video/1', host: 'tiktok.com', title: null, text: 'Crispy butter chicken tacos 🌮🔥 #fyp #tacos', imageUrl: null, structured: null };
  const ing = (name: string) => v2Ing({ original: name.toLowerCase(), quantity: 1, name, estimated: true });
  const out = fromAi(
    {
      is_recipe: true, title: 'Crispy Butter Chicken Tacos', servings: 4, tags: [],
      ingredients: [ing('Boneless chicken thighs'), ing('Greek yogurt'), ing('Fresh ginger'), ing('Garam masala'), ing('Crushed tomatoes'), ing('Heavy cream'), ing('Small corn tortillas'), ing('Lime'), ing('Saffron threads')],
      steps: [
        v2Step('Toss the chicken with the yogurt, ginger and garam masala. Marinate for 30 minutes.'),
        v2Step('Simmer the tomatoes and cream, then add the chicken.'),
        v2Step('Fill the warm tortillas and squeeze over the lime.'),
      ],
    } as never,
    material,
  );
  // Every ingredient the steps use stays (marked estimated); one the steps never mention is still dropped.
  assert.deepEqual(out.recipe.ingredients.map((i) => i.name), ['Boneless chicken thighs', 'Greek yogurt', 'Fresh ginger', 'Garam masala', 'Crushed tomatoes', 'Heavy cream', 'Small corn tortillas', 'Lime']);
  assert.ok(out.recipe.ingredients.every((i) => i.estimated));
  assert.deepEqual(out.dropped, ['Saffron threads']);
});

/* ---------------- handler ---------------- */

/** Old-style test ingredient ({ amount }) or v2 ({ quantity }) → the v2 AI shape. */
const v2Ing = (i: Record<string, unknown>) => ({ original: '', quantity: 0, unit: '', name: '', note: '', estimated: false, added_basic: false, ...i, ...(i.amount !== undefined ? { quantity: i.amount } : {}) });
const v2Step = (st: unknown) => (typeof st === 'string' ? { text: st, ingredient_indexes: [], timer_seconds: 0, estimated: false } : st);

const fakeAi = (over: Record<string, unknown> = {}): AiCaller => async (m) => {
  // A tiny "model": reads ingredient lines from the text, and also invents "secret sauce".
  const lines = m.text.split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2));
  const ingredients = (over.ingredients as Record<string, unknown>[] | undefined) ?? [...lines.map((l) => ({ original: l, amount: 1, unit: '', name: l.replace(/^[\d½¼¾\s]+(g|tablespoons|cloves|cups?)?\s*/, '') })), { original: '1 tbsp secret sauce', amount: 1, unit: 'tbsp', name: 'secret sauce' }];
  const steps = (over.steps as unknown[] | undefined) ?? ['Cook.', 'Eat.'];
  return {
    is_recipe: true, title: m.structured?.title ?? 'Something', description: '', meal_type: 'dinner', category: 'Dinner',
    servings: 4, servings_estimated: false, prep_minutes: 10, cook_minutes: 15, time_estimated: false, tags: [],
    diet: { vegetarian: false, vegan: false, gluten_free: false, dairy_free: false, pork_free: true },
    nutrition_per_serving: { available: true, calories: 500, protein_g: 20, carbs_g: 60, fat_g: 15, from_source: true },
    ...over,
    ingredients: ingredients.map(v2Ing),
    steps: steps.map(v2Step),
  } as Awaited<ReturnType<AiCaller>>;
};

test('website with JSON-LD + AI: complete, invented ingredient dropped with a warning, cached', async () => {
  let calls = 0;
  const ai: AiCaller = async (m) => {
    calls++;
    return fakeAi()(m);
  };
  const d = deps({ ai, fetchImpl: fakeFetch({ 'https://blog.example.com/pasta': { body: WPRM } }) });
  const { status, json } = await post(d, { url: 'https://blog.example.com/pasta' });
  assert.equal(status, 200);
  assert.ok(json.ok);
  if (!json.ok) return;
  assert.equal(json.status, 'complete', JSON.stringify(json.missing));
  assert.equal(json.recipe.ingredients.length, 6);
  assert.ok(json.warnings.some((w) => /secret sauce/.test(w)));
  assert.ok(json.source.usedStructuredData && json.source.usedAi);
  assert.equal(json.recipe.nutrition?.estimated, true);
  await post(d, { url: 'https://blog.example.com/pasta' });
  assert.equal(calls, 1, 'second import should come from the cache');
});

test('no API key: JSON-LD still imports by code, with site nutrition', async () => {
  const d = deps({ fetchImpl: fakeFetch({ 'https://blog.example.com/pasta': { body: WPRM } }) });
  const { json } = await post(d, { url: 'https://blog.example.com/pasta' });
  assert.ok(json.ok);
  if (!json.ok) return;
  assert.equal(json.recipe.ingredients[0].amount, 400);
  assert.equal(json.recipe.ingredients[0].unit, 'g');
  assert.equal(json.recipe.nutrition?.calories, 520);
  assert.ok(json.warnings.some((w) => /isn’t set up/.test(w)));
});

test('no API key and no JSON-LD: honest failure with what we found', async () => {
  const d = deps({ fetchImpl: fakeFetch({ 'https://nojsonld.example.com/': { body: NO_JSONLD } }) });
  const { status, json } = await post(d, { url: 'https://nojsonld.example.com/' });
  assert.equal(status, 503);
  assert.ok(!json.ok && json.code === 'setup' && json.partial?.title === "Grandma's Pancakes");
});

test('a bad key or no credit is our setup, not "try again later"; a busy AI is', () => {
  for (const e of [{ status: 401 }, { status: 400, message: 'Your credit balance is too low' }, { status: 404 }]) assert.equal(aiError(e).reason, 'setup');
  for (const e of [{ status: 429 }, { status: 529 }, new Error('network')]) assert.equal(aiError(e).reason, 'api');
});

test('nutrition recounts have their own limit: they never use up imports, and a broken counter is not "all used"', async () => {
  const limiter = new MemoryLimiter();
  const keys: string[] = [];
  const spy = { hit: (k: string, w: number, m: number) => (keys.push(k), limiter.hit(k, w, m)) };
  await post(deps({ limiter: spy, nutritionAi: async () => ({ available: false }) as never }), { nutrition: { title: 'Soup', ingredients: ['1 onion'], steps: [] } });
  assert.ok(keys.includes('global-nutrition-day') && !keys.includes('global-ai-day'));
  const broken = { hit: (k: string, w: number, m: number) => (k === 'global-ai-day' ? Promise.reject(new Error('down')) : limiter.hit(k, w, m)) };
  const { json } = await post(deps({ limiter: broken, ai: fakeAi(), fetchImpl: fakeFetch({ 'https://blog.example.com/pasta': { body: WPRM } }) }), { url: 'https://blog.example.com/pasta' });
  assert.ok(!json.ok && json.code === 'server_error');
});

test('YouTube with a recipe in the description goes to the AI; without one says so', async () => {
  const seen: SourceMaterial[] = [];
  const ai: AiCaller = async (m) => {
    seen.push(m);
    return fakeAi({ ingredients: [{ original: '500g beef mince', amount: 500, unit: 'g', name: 'beef mince' }], title: 'Chili' })(m);
  };
  const routes = {
    'https://www.youtube.com/oembed': { body: JSON.stringify({ title: 'Best chili', thumbnail_url: 'https://i.ytimg.com/x.jpg' }), headers: { 'content-type': 'application/json' } },
    'https://www.youtube.com/watch?v=abc123def45': { body: YT_PAGE },
    'https://www.youtube.com/watch?v=empty000000': { body: YT_PAGE_EMPTY },
  };
  const d = deps({ ai, fetchImpl: fakeFetch(routes) });
  const ok = await post(d, { url: 'https://youtu.be/abc123def45' });
  assert.ok(ok.json.ok);
  assert.match(seen[0].text, /kidney beans/);
  const none = await post(d, { url: 'https://www.youtube.com/shorts/empty000000' });
  assert.ok(!none.json.ok && none.json.code === 'no_text' && none.json.partial?.title === 'Best chili');
});

test('TikTok captions: recipe vs. no recipe', async () => {
  const d = deps({ ai: fakeAi({ ingredients: [{ original: '1 block feta', amount: 1, unit: '', name: 'feta' }] }), fetchImpl: fakeFetch({ 'https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40a%2Fvideo%2F1': { body: TIKTOK_OEMBED }, 'https://www.tiktok.com/oembed': { body: TIKTOK_EMPTY } }) });
  const ok = await post(d, { url: 'https://www.tiktok.com/@a/video/1' });
  assert.ok(ok.json.ok, JSON.stringify(ok.json));
  const none = await post(d, { url: 'https://www.tiktok.com/@a/video/2' });
  assert.ok(!none.json.ok && none.json.code === 'no_text');
});

test('Instagram: caption read from metadata; login wall reported; pasted caption rescues it', async () => {
  const d = deps({ ai: fakeAi({ ingredients: [{ original: '1 can chickpeas', amount: 1, unit: 'can', name: 'chickpeas' }] }), fetchImpl: fakeFetch({ 'https://www.instagram.com/p/OK/': { body: IG_PAGE }, 'https://www.instagram.com/p/LOGIN/': { body: IG_LOGIN } }) });
  const ok = await post(d, { url: 'https://www.instagram.com/p/OK/' });
  assert.ok(ok.json.ok);
  const wall = await post(d, { url: 'https://www.instagram.com/p/LOGIN/' });
  assert.ok(!wall.json.ok && wall.json.code === 'blocked');
  const rescued = await post(d, { url: 'https://www.instagram.com/p/LOGIN/', text: 'Chickpea bowl: 1 can chickpeas, 1 tbsp oil. Roast 25 min.' });
  assert.ok(rescued.json.ok);
  if (rescued.json.ok) assert.ok(rescued.json.warnings.some((w) => /pasted/.test(w)));
});

test('partial result lists what is missing', async () => {
  const d = deps({ ai: async () => ({ is_recipe: true, title: 'Mystery stew', servings: 0, total_minutes: 0, category: 'Unknown', tags: [], ingredients: [{ original: 'beef', amount: 0, unit: '', name: 'beef' }, { original: 'carrots', amount: 0, unit: '', name: 'carrots' }], steps: [], nutrition_per_serving: { available: false, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, from_source: false } }) });
  const { json } = await post(d, { text: 'Mystery stew. Throw beef and carrots in a pot, my nan never measured anything.' });
  assert.ok(json.ok);
  if (!json.ok) return;
  assert.equal(json.status, 'partial');
  // Two ingredients and no steps: both count as missing (fewer than 3 ingredients or 2 steps).
  assert.deepEqual(json.missing, ['ingredients', 'steps', 'amounts', 'servings', 'minutes']);
  assert.equal(json.recipe.nutrition, null);
});

test('not a recipe', async () => {
  const d = deps({ ai: async () => ({ is_recipe: false, title: '', servings: 0, total_minutes: 0, category: 'Unknown', tags: [], ingredients: [], steps: [], nutrition_per_serving: { available: false, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, from_source: false } }) });
  const { status, json } = await post(d, { text: 'My holiday in Spain was lovely, the beach was great and the hotel too.' });
  assert.equal(status, 422);
  assert.ok(!json.ok && json.code === 'not_a_recipe');
});

test('rate limits per device, then the daily AI cap', async () => {
  const d = deps({ ai: fakeAi(), dailyAiCap: 8 });
  const text = 'Toast: 2 slices bread, 1 tbsp butter. Toast the bread and butter it.';
  const statuses: number[] = [];
  for (let i = 0; i < 8; i++) statuses.push((await post(d, { text })).status);
  assert.deepEqual(statuses.slice(0, 6), [200, 200, 200, 200, 200, 200]);
  assert.equal(statuses[6], 429);
  // Other devices still work until the global cap is reached.
  const others: string[] = [];
  for (let i = 0; i < 4; i++) {
    const r = await post(d, { text }, { 'x-install-id': `other-device-00000000${i}` });
    others.push(r.json.ok ? 'ok' : r.json.code);
  }
  assert.deepEqual(others, ['ok', 'ok', 'daily_cap', 'daily_cap']);
});

test('bad requests', async () => {
  const d = deps();
  assert.equal((await post(d, { url: 'http://169.254.169.254/latest' })).status, 400);
  assert.equal((await post(d, {})).status, 400);
  assert.equal((await post(d, { text: 'hi' })).status, 400);
  assert.equal((await post(d, { text: 'x' }, { 'x-install-id': 'bad' })).status, 400);
  const big = await handle(new Request('http://localhost/', { method: 'POST', body: 'x'.repeat(70_000), headers: { 'x-install-id': 'test-install-0000000001' } }), d);
  assert.equal(big.status, 400);
  const pre = await handle(new Request('http://localhost/', { method: 'OPTIONS' }), d);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), '*');
});

test('site errors become friendly messages', async () => {
  const d = deps({ fetchImpl: fakeFetch({ 'https://www.blocked.example.com/': { status: 403, body: 'no' }, 'https://gone.example.com/': { status: 404, body: 'no' } }) });
  const blocked = await post(d, { url: 'https://www.blocked.example.com/' });
  assert.ok(!blocked.json.ok && blocked.json.code === 'blocked');
  const gone = await post(d, { url: 'https://gone.example.com/' });
  assert.ok(!gone.json.ok && gone.json.code === 'fetch_failed');
});

test('server key: new secret keys preferred, legacy fallback; JWTs also go in Authorization', () => {
  assert.equal(pickServerKey('{"default":"sb_secret_abc"}', 'eyJlegacy'), 'sb_secret_abc');
  assert.equal(pickServerKey('{"other":"sb_secret_x"}', 'eyJlegacy'), 'sb_secret_x');
  assert.equal(pickServerKey('', 'eyJlegacy'), 'eyJlegacy');
  assert.equal(pickServerKey('not json', 'eyJlegacy'), 'eyJlegacy');
  assert.equal(serverHeaders('sb_secret_abc').authorization, undefined);
  assert.equal(serverHeaders('sb_secret_abc').apikey, 'sb_secret_abc');
  assert.equal(serverHeaders('eyJabc').authorization, 'Bearer eyJabc');
});

const TIKTOK_PAGE = `<html><head><meta property="og:description" content="Chicken shawarma at home…"></head><body>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"__DEFAULT_SCOPE__":{"webapp.video-detail":{"itemInfo":{"itemStruct":{"id":"7300000000000000001","desc":"Chicken shawarma at home 🔥\\nIngredients:\\n500g chicken thighs\\n2 tbsp yogurt\\n1 tsp cumin\\n1 tsp paprika\\n3 garlic cloves\\nMarinate 1 hour, then roast at 220C for 25 min. #shawarma #fyp","music":{"desc":"original sound"}}}}}}</script></body></html>`;

test('TikTok page description: the video desc, not music or other videos', () => {
  const d = tikTokDescription(TIKTOK_PAGE)!;
  assert.match(d, /500g chicken thighs\n2 tbsp yogurt/);
  assert.equal(tikTokDescription('<html>"desc":"other video"</html>'), null);
});

test('TikTok share links are resolved and the full page caption beats a shortened oEmbed title', async () => {
  const seen: string[] = [];
  const ai: AiCaller = async (m) => {
    seen.push(m.text);
    return fakeAi({ title: 'Chicken shawarma', ingredients: [{ original: '500g chicken thighs', amount: 500, unit: 'g', name: 'chicken thighs' }] })(m);
  };
  const full = 'https://www.tiktok.com/@cook/video/7300000000000000001';
  const fetchImpl = fakeFetch({
    'https://www.tiktok.com/t/ZTabc123/': { status: 301, body: '', headers: { location: `${full}?_r=1` } },
    [full]: { body: TIKTOK_PAGE },
    [`https://www.tiktok.com/oembed?url=${encodeURIComponent(full)}`]: { body: JSON.stringify({ title: 'Chicken shawarma at home 🔥', author_name: 'cook' }), headers: { 'content-type': 'application/json' } },
  });
  const { json } = await post(deps({ ai, fetchImpl }), { url: 'https://www.tiktok.com/t/ZTabc123/' });
  assert.ok(json.ok, JSON.stringify(json));
  assert.match(seen[0], /2 tbsp yogurt/);
  if (json.ok) assert.equal(json.recipe.sourceUrl, full);
});

test('TikTok page blocked: oEmbed caption alone still works', async () => {
  const d = deps({
    ai: fakeAi({ ingredients: [{ original: '1 block feta', amount: 1, unit: '', name: 'feta' }] }),
    fetchImpl: fakeFetch({ 'https://www.tiktok.com/@a/video/9': { status: 403, body: 'no' }, 'https://www.tiktok.com/oembed': { body: TIKTOK_OEMBED } }),
  });
  const r = await post(d, { url: 'https://www.tiktok.com/@a/video/9' });
  assert.ok(r.json.ok, JSON.stringify(r.json));
});

test('vm.tiktok.com short link: resolved to the full video link even when TikTok refuses the page; creator credited', async () => {
  const full = 'https://www.tiktok.com/@pastaqueen/video/7300000000000000002';
  const asked: string[] = [];
  const routes = fakeFetch({
    'https://vm.tiktok.com/ZMabc/': { status: 301, body: '', headers: { location: full } },
    [full]: { status: 403, body: 'no bots' },
    [`https://www.tiktok.com/oembed?url=${encodeURIComponent(full)}`]: {
      body: JSON.stringify({ ...JSON.parse(TIKTOK_OEMBED), author_name: 'Pasta Queen', author_url: 'https://www.tiktok.com/@pastaqueen' }),
      headers: { 'content-type': 'application/json' },
    },
  });
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    asked.push(String(input));
    return routes(input, init);
  }) as typeof fetch;
  const ai = fakeAi({ ingredients: [{ original: '1 block feta', amount: 1, unit: '', name: 'feta' }] });
  const { json } = await post(deps({ ai, fetchImpl }), { url: 'https://vm.tiktok.com/ZMabc/' });
  assert.ok(json.ok, JSON.stringify(json));
  assert.ok(asked.some((u) => u === `https://www.tiktok.com/oembed?url=${encodeURIComponent(full)}`));
  if (json.ok) {
    assert.equal(json.recipe.sourceUrl, full);
    assert.equal(json.recipe.imageUrl, 'https://p16.example.com/t.jpg');
    assert.deepEqual(json.source.credit, { handle: '@pastaqueen', profileUrl: 'https://www.tiktok.com/@pastaqueen', siteName: null });
  }
});

test('YouTube Shorts: creator credit from oEmbed (channel name when there is no @handle)', async () => {
  const ai = fakeAi({ ingredients: [{ original: '500g beef mince', amount: 500, unit: 'g', name: 'beef mince' }], title: 'Chili' });
  const oembed = (author_url: string) => ({ body: JSON.stringify({ title: 'Best chili', author_name: 'Chili Kitchen', author_url, thumbnail_url: 'https://i.ytimg.com/x.jpg' }), headers: { 'content-type': 'application/json' } });
  const page = { body: YT_PAGE };
  const a = await post(deps({ ai, fetchImpl: fakeFetch({ 'https://www.youtube.com/oembed': oembed('https://www.youtube.com/@chilikitchen'), 'https://www.youtube.com/watch?v=abc123def45': page }) }), { url: 'https://www.youtube.com/shorts/abc123def45' });
  assert.ok(a.json.ok && a.json.source.credit?.handle === '@chilikitchen' && a.json.recipe.sourceUrl === 'https://www.youtube.com/watch?v=abc123def45');
  const b = await post(deps({ ai, fetchImpl: fakeFetch({ 'https://www.youtube.com/oembed': oembed('https://www.youtube.com/channel/UC123'), 'https://www.youtube.com/watch?v=abc123def45': page }) }), { url: 'https://youtu.be/abc123def45' });
  assert.ok(b.json.ok && b.json.source.credit?.handle === 'Chili Kitchen' && b.json.source.credit?.profileUrl === 'https://www.youtube.com/channel/UC123');
});

test('Websites: credited by og:site_name, else the host; og:image is the picture', async () => {
  const page = (meta: string) => `<html><head>${meta}<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'Soup', recipeYield: '2', totalTime: 'PT20M', recipeIngredient: ['1 onion', '500 ml stock'], recipeInstructions: ['Cook the onion.', 'Add stock and simmer.'] })}</script></head><body></body></html>`;
  const d = deps({
    fetchImpl: fakeFetch({
      'https://www.soupsite.com/soup': { body: page('<meta property="og:site_name" content="Soup Site"><meta property="og:image" content="https://www.soupsite.com/soup.jpg">') },
      'https://plain.example.org/soup': { body: page('') },
    }),
  });
  const a = await post(d, { url: 'https://www.soupsite.com/soup' });
  assert.ok(a.json.ok && a.json.source.credit?.siteName === 'Soup Site' && a.json.recipe.imageUrl === 'https://www.soupsite.com/soup.jpg');
  const b = await post(d, { url: 'https://plain.example.org/soup' });
  assert.ok(b.json.ok && b.json.source.credit?.siteName === 'plain.example.org' && b.json.recipe.imageUrl === null);
});

test('preview: picture, creator and full link right away, without AI and without using an import', async () => {
  const full = 'https://www.tiktok.com/@pastaqueen/video/7300000000000000003';
  let aiCalls = 0;
  const d = deps({
    ai: async (m) => {
      aiCalls++;
      return fakeAi({ ingredients: [] })(m);
    },
    fetchImpl: fakeFetch({
      'https://vm.tiktok.com/ZMprev/': { status: 301, body: '', headers: { location: full } },
      [full]: { status: 403, body: 'no' },
      'https://www.tiktok.com/oembed': { body: JSON.stringify({ title: 'Feta pasta', author_name: 'Pasta Queen', author_url: 'https://www.tiktok.com/@pastaqueen', thumbnail_url: 'https://p16.example.com/t.jpg' }), headers: { 'content-type': 'application/json' } },
    }),
  });
  for (let i = 0; i < 25; i++) {
    const res = await handle(new Request('http://localhost/import-recipe', { method: 'POST', body: JSON.stringify({ url: 'https://vm.tiktok.com/ZMprev/', preview: true }), headers: { 'content-type': 'application/json', 'x-install-id': 'test-install-0000000009' } }), d);
    const j = (await res.json()) as { ok: boolean; preview: { sourceUrl: string; imageUrl: string; credit: { handle: string } } };
    assert.equal(res.status, 200);
    assert.equal(j.preview.sourceUrl, full);
    assert.equal(j.preview.imageUrl, 'https://p16.example.com/t.jpg');
    assert.equal(j.preview.credit.handle, '@pastaqueen');
  }
  assert.equal(aiCalls, 0);
});

test('10 imports a day per device', async () => {
  const { LIMITS } = await import('../supabase/functions/import-recipe/lib/limits.ts');
  assert.equal(LIMITS.devicePerDay, 10);
});

test('v2: no method in the caption → AI-written steps marked estimated; ingredient ids, timers and estimates flow through', async () => {
  const caption = 'Hot honey crispy chicken burger 🍔🔥 4 chicken thighs, 2 cups buttermilk, 2 cups flour, 4 brioche buns, hot honey, pickles #fyp #burger';
  const d = deps({
    ai: async (m) => ({
      ...(await fakeAi()(m)),
      title: 'hot honey crispy chicken burger 🍔',
      servings: 4, servings_estimated: true, time_estimated: true,
      ingredients: [
        v2Ing({ original: '4 chicken thighs', quantity: 4, name: 'Chicken thighs' }),
        v2Ing({ original: '2 cups buttermilk', quantity: 2, unit: 'cup', name: 'Buttermilk' }),
        v2Ing({ original: '2 cups flour', quantity: 2, unit: 'cup', name: 'Flour' }),
        v2Ing({ original: '4 brioche buns', quantity: 4, name: 'Brioche buns' }),
        v2Ing({ original: 'hot honey', quantity: 3, unit: 'tbsp', name: 'Hot honey', estimated: true }),
        v2Ing({ original: 'pickles', quantity: 8, unit: 'slice', name: 'Pickles', estimated: true }),
        v2Ing({ original: '', quantity: 500, unit: 'ml', name: 'Vegetable oil', note: 'for frying', added_basic: true }),
        v2Ing({ original: '', quantity: 30, unit: 'g', name: 'Parmesan', added_basic: true }),
      ],
      steps: [
        { text: 'Soak the chicken in buttermilk for 30 minutes.', ingredient_indexes: [0, 1], timer_seconds: 1800, estimated: true },
        { text: 'Dredge in flour and fry in hot oil for 6 minutes.', ingredient_indexes: [2, 6], timer_seconds: 0, estimated: true },
        { text: 'Toss in hot honey and build the burgers with pickles in the buns.', ingredient_indexes: [4, 5, 3], timer_seconds: 0, estimated: true },
      ],
    }),
  });
  const material = { kind: 'text' as const, url: null, host: null, title: null, text: caption, imageUrl: null, structured: null };
  const { gatherSource } = await import('../supabase/functions/import-recipe/lib/sources.ts');
  void gatherSource;
  const { json } = await post(d, { text: caption });
  void material;
  assert.ok(json.ok, JSON.stringify(json));
  if (!json.ok) return;
  const r = json.recipe;
  assert.equal(json.status, 'complete');
  assert.equal(r.title, 'Hot Honey Crispy Chicken Burger');
  // The added basic (oil) stays, estimated; parmesan is not a basic and not in the source: dropped.
  assert.deepEqual(r.ingredients.map((i) => i.name), ['Chicken thighs', 'Buttermilk', 'Flour', 'Brioche buns', 'Hot honey', 'Pickles', 'Vegetable oil']);
  assert.equal(r.ingredients[6].estimated, true);
  assert.equal(r.ingredients[1].unit, 'cup');
  assert.deepEqual(r.stepMeta?.map((m) => m.ingredientIds), [['i1', 'i2'], ['i3', 'i7'], ['i5', 'i6', 'i4']]);
  assert.deepEqual(r.stepMeta?.map((m) => m.timerSeconds), [1800, 360, null]);
  assert.ok(r.stepMeta?.every((m) => m.estimated));
  assert.deepEqual(r.estimated, { servings: true, time: true, steps: true, amounts: true, ingredients: true });
});

test('v2 checks: Title Case, combined lines split, units fixed, amounts out of notes, every ingredient in a step', async () => {
  const { titleCase, splitCombined, normalizeUnit, timerFromText, validateRecipe } = await import('../supabase/functions/import-recipe/lib/validate.ts');
  assert.equal(titleCase('EASY one-pan chicken with rice 🍗 #dinner'), 'Easy One-Pan Chicken with Rice');
  assert.equal(titleCase('the BBQ ribs'), 'The BBQ Ribs');
  assert.deepEqual(splitCombined([{ amount: null, unit: '', name: 'salt, black pepper', original: 'salt, black pepper' }]).map((i) => i.name), ['Salt', 'Black pepper']);
  assert.equal(normalizeUnit('Cups'), 'cup');
  assert.equal(normalizeUnit('tablespoons'), 'tbsp');
  assert.equal(normalizeUnit('handful'), null);
  assert.equal(timerFromText('Simmer for 8–10 minutes'), 600);
  assert.equal(timerFromText('Bake 1 hour'), 3600);
  const { recipe, problems } = validateRecipe({
    title: 'soup', servings: 2, minutes: 20, category: null, tags: [], nutrition: null, imageUrl: null, sourceUrl: null,
    ingredients: [
      { amount: 1, unit: 'cans', name: 'chickpeas', original: '1 can chickpeas', note: 'drained (1 can)' },
      { amount: 1, unit: 'handful', name: 'basil', original: 'a handful of basil' },
      { amount: 2, unit: 'cloves', name: 'garlic', original: '2 garlic cloves' },
    ],
    steps: ['Warm the chickpeas.', 'Serve.'],
    stepMeta: [{ ingredientIds: ['i1', 'i9'], timerSeconds: null, estimated: false }],
  });
  assert.equal(recipe.title, 'Soup');
  assert.equal(recipe.ingredients[0].unit, 'can');
  assert.equal(recipe.ingredients[0].note, 'drained');
  assert.equal(recipe.ingredients[1].unit, '');
  assert.equal(recipe.ingredients[1].note, 'handful');
  assert.equal(recipe.ingredients[2].unit, 'clove');
  assert.deepEqual(recipe.stepMeta?.map((m) => m.ingredientIds), [['i1', 'i2', 'i3'], []]);
  assert.ok(problems.some((p) => /handful/.test(p)));
  assert.ok(problems.some((p) => /Garlic/.test(p)));
});

test('TikTok refuses oEmbed to the server: creator from the link, cover from the page data', async () => {
  const url = 'https://www.tiktok.com/@crispykitchen/video/7400000000000000201';
  const caption = 'Cornflake tenders. 600g chicken tenders, 100g cornflakes, 60g flour. Coat and fry for 6 minutes.';
  const html = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">{"itemStruct":{"desc":${JSON.stringify(caption)},"author":{"uniqueId":"crispykitchen"},"video":{"cover":"https:\\u002F\\u002Fp16.example.com\\u002Fcover.jpg"}}}</script>`;
  const fb = tikTokFallback(url, html);
  assert.deepEqual(fb.credit, { handle: '@crispykitchen', profileUrl: 'https://www.tiktok.com/@crispykitchen', siteName: null });
  assert.equal(fb.imageUrl, 'https://p16.example.com/cover.jpg');
  // No @ in the link: the page's uniqueId. No page: nothing (the app asks TikTok from the phone).
  assert.equal(tikTokFallback('https://www.tiktok.com/t/abc', html).credit?.handle, '@crispykitchen');
  assert.deepEqual(tikTokFallback('https://www.tiktok.com/t/abc', null), { credit: undefined, imageUrl: null });

  const d = deps({
    ai: fakeAi({ ingredients: [{ original: '600g chicken tenders', amount: 600, unit: 'g', name: 'chicken tenders' }] }),
    fetchImpl: fakeFetch({ [url]: { body: html, headers: { 'content-type': 'text/html' } }, 'https://www.tiktok.com/oembed': { status: 403, body: 'blocked' } }),
  });
  const { json } = await post(d, { url });
  assert.ok(json.ok, JSON.stringify(json));
  if (json.ok) {
    assert.equal(json.source.credit?.handle, '@crispykitchen');
    assert.equal(json.recipe.imageUrl, 'https://p16.example.com/cover.jpg');
  }
});

test('nutrition rules: frying oil absorbed only, dips counted and listed, serving size', () => {
  assert.match(NUTRITION_RULES, /absorbs/);
  assert.match(NUTRITION_RULES, /Never the whole amount of oil/);
  assert.match(NUTRITION_RULES, /greasing/);
  assert.match(NUTRITION_RULES, /Dipping sauces[^.]*count fully/);
  const n = nutritionFromAi({
    available: true, calories: 520, protein_g: 34, carbs_g: 40, fat_g: 20, from_source: false,
    serving_size: '1 serving = 3 tenders',
    breakdown: [{ name: 'Hot honey (dip)', calories: 60 }, { name: '', calories: 10 }, { name: 'Too big', calories: 900 }],
  });
  assert.equal(n?.servingSize, '3 tenders');
  assert.deepEqual(n?.breakdown, [{ name: 'Hot honey (dip)', calories: 60 }]);
  assert.equal(nutritionFromAi({ available: true, calories: 400, protein_g: 1, carbs_g: 1, fat_g: 1, from_source: false, serving_size: '', breakdown: [] })?.servingSize, undefined);
});

test('nutrition only: a saved import is counted again (limited, needs the AI)', async () => {
  const seen: string[] = [];
  const d = { ...deps({ ai: fakeAi() }), nutritionAi: async (input: { ingredients: string[] }) => {
    seen.push(...input.ingredients);
    return { available: true, calories: 450, protein_g: 30, carbs_g: 40, fat_g: 15, from_source: false, serving_size: '3 tenders', breakdown: [{ name: 'Frying oil (absorbed)', calories: 120 }] };
  } };
  const { json } = await post(d, { nutrition: { title: 'Tenders', servings: 4, ingredients: ['600 g chicken', '1 l oil (for frying)'], steps: ['Fry.'] } });
  const body = json as unknown as { ok: boolean; nutrition: { calories: number; servingSize: string; breakdown: unknown[] } };
  assert.equal(body.ok, true);
  assert.equal(body.nutrition.calories, 450);
  assert.equal(body.nutrition.servingSize, '3 tenders');
  assert.deepEqual(seen, ['600 g chicken', '1 l oil (for frying)']);
  const none = await post({ ...deps({ ai: fakeAi() }), nutritionAi: null }, { nutrition: { ingredients: ['x'] } });
  assert.equal((none.json as { ok: boolean }).ok, false);
});

test('reused imports: the second import of a link (any form) skips the AI, still counts, stores nothing about the user', async () => {
  const { MemoryShared } = await import('../supabase/functions/import-recipe/lib/shared.ts');
  const full = 'https://www.tiktok.com/@crispykitchen/video/7400000000000000201';
  const caption = 'Cornflake tenders. 600g chicken tenders, 100g cornflakes, 60g flour. Coat and fry for 6 minutes.';
  const html = `<script>{"itemStruct":{"desc":${JSON.stringify(caption)},"video":{"cover":"https://p16.example.com/fresh.jpg"}}}</script>`;
  let aiCalls = 0;
  const shared = new MemoryShared();
  const limiter = new MemoryLimiter();
  const d = deps({
    limiter,
    cache: null,
    shared,
    ai: async (m) => {
      aiCalls += 1;
      return fakeAi({
        ingredients: [
          { original: '600g chicken tenders', amount: 600, unit: 'g', name: 'chicken tenders' },
          { original: '100g cornflakes', amount: 100, unit: 'g', name: 'cornflakes' },
          { original: '60g flour', amount: 60, unit: 'g', name: 'flour' },
        ],
      })(m);
    },
    fetchImpl: fakeFetch({
      'https://vm.tiktok.com/ZMcorn/': { status: 301, body: '', headers: { location: `${full}?_r=1&is_from_webapp=1` } },
      [full]: { body: html, headers: { 'content-type': 'text/html' } },
      'https://www.tiktok.com/oembed': { status: 403, body: 'no' },
    }),
  });
  const first = await post(d, { url: `${full}?_r=1` }, { 'x-install-id': 'device-aaaaaaaaaaaaaaaa' });
  assert.ok(first.json.ok, JSON.stringify(first.json));
  assert.equal(aiCalls, 1);
  // Stored under the link in one form, with nothing from the request.
  const row = [...shared.rows.values()][0];
  assert.equal(row.link, 'https://tiktok.com/@crispykitchen/video/7400000000000000201');
  const stored = JSON.stringify(row.result);
  assert.ok(!stored.includes('device-aaaa') && !stored.includes('install'), 'no device or user in the shared row');

  // Another person, another form of the link: no AI call, same recipe, fresh picture.
  const second = await post(d, { url: `${full}?is_from_webapp=1&sender_device=pc` }, { 'x-install-id': 'device-bbbbbbbbbbbbbbbb' });
  assert.ok(second.json.ok);
  assert.equal(aiCalls, 1);
  if (second.json.ok && first.json.ok) {
    assert.equal(second.json.source.reused, true);
    assert.equal(second.json.recipe.title, first.json.recipe.title);
    assert.equal(second.json.recipe.imageUrl, 'https://p16.example.com/fresh.jpg');
  }
  // A share link resolves to the same video: reused too.
  const third = await post(d, { url: 'https://vm.tiktok.com/ZMcorn/' }, { 'x-install-id': 'device-cccccccccccccccc' });
  assert.ok(third.json.ok && third.json.source.reused);
  assert.equal(aiCalls, 1);
  // Text pasted with the link makes it the user's own: read again.
  await post(d, { url: full, text: 'my notes: double the honey' }, { 'x-install-id': 'device-dddddddddddddddd' });
  assert.equal(aiCalls, 2);

  // Reused imports still count toward the device's daily limit.
  const busy = deps({ limiter: new MemoryLimiter(), cache: null, shared, ai: null, fetchImpl: d.fetchImpl });
  let last;
  for (let i = 0; i < 11; i++) last = await post(busy, { url: full }, { 'x-install-id': 'device-eeeeeeeeeeeeeeee' });
  assert.equal(last!.status, 429);
});

test('an import with steps but only one ingredient is incomplete (asks for the rest)', async () => {
  const { assemble } = await import('../supabase/functions/import-recipe/lib/handler.ts');
  const recipe = { title: 'Chicken shawarma', ingredients: [{ original: '2 tbsp vegetable oil', amount: 2, unit: 'tbsp', name: 'Vegetable oil' }], steps: ['Marinate the chicken.', 'Roast it.'], servings: 4, minutes: 40 };
  const r = assemble(recipe as never, { kind: 'tiktok', host: 'tiktok.com' } as never, [], true);
  assert.equal(r.status, 'partial');
  assert.ok(r.missing.includes('ingredients'));
});

test('a rough copy (no AI) goes to that user only: never kept, marked, and the next import uses the AI', async () => {
  const { MemoryShared } = await import('../supabase/functions/import-recipe/lib/shared.ts');
  const shared = new MemoryShared();
  const cache = new MemoryCache();
  const url = 'https://blog.example.com/pasta';
  const same = { shared, cache, fetchImpl: fakeFetch({ [url]: { body: WPRM } }) };
  const rough = await post(deps({ ...same, ai: async () => { throw new Error('overloaded'); } }), { url });
  assert.ok(rough.json.ok && rough.json.source.rough && !rough.json.source.usedAi);
  assert.equal(shared.rows.size, 0);
  const good = await post(deps({ ...same, ai: fakeAi() }), { url });
  assert.ok(good.json.ok && good.json.source.usedAi && !good.json.source.rough && !good.json.source.reused);
  assert.equal(shared.rows.size, 1);

  // Rough copies kept by older versions are ignored.
  const row = [...shared.rows.values()][0];
  if (rough.json.ok) row.result = { ...rough.json, source: { ...rough.json.source, rough: undefined } };
  const again = await post(deps({ ...same, cache: null, ai: fakeAi() }), { url });
  assert.ok(again.json.ok && again.json.source.usedAi && !again.json.source.reused);
});

test('at the daily limit: a friendly message, never a rough recipe, even when the page lists it all', async () => {
  const { MemoryShared } = await import('../supabase/functions/import-recipe/lib/shared.ts');
  const shared = new MemoryShared();
  const limiter = new MemoryLimiter();
  await limiter.hit('global-ai-day', 86400, 1);
  const { status, json } = await post(deps({ shared, limiter, dailyAiCap: 1, ai: fakeAi(), fetchImpl: fakeFetch({ 'https://blog.example.com/pasta': { body: WPRM } }) }), { url: 'https://blog.example.com/pasta' });
  assert.equal(status, 503);
  assert.ok(!json.ok && json.code === 'daily_cap' && /used all its imports/.test(json.message) && json.retryAfter);
  assert.equal(shared.rows.size, 0);
});
