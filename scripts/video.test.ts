/**
 * Reading a TikTok video when its caption has no recipe: when it's used, getting the video
 * (cookies), the Gemini request, and the whole import with a fake Gemini.
 *
 * Run: node --test scripts/video.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handle, type Deps } from '../supabase/functions/import-recipe/lib/handler.ts';
import { MemoryCache, MemoryLimiter } from '../supabase/functions/import-recipe/lib/limits.ts';
import type { AiCaller } from '../supabase/functions/import-recipe/lib/extract.ts';
import { captionHasRecipe, fetchTikTokVideo, geminiVideoReader, toBase64, videoAddresses, videoAsText, type VideoReader } from '../supabase/functions/import-recipe/lib/video.ts';

const PAGE_URL = 'https://www.tiktok.com/@aflavorfulbite/video/7701314628961307917';
const VIDEO_URL = 'https://v16-webapp-prime.tiktok.com/video/tos/abc/video.mp4?a=1';
const CAPTION = 'crispy butter chicken tacos 🌮✨ - easy and crispy tacos filled with delicious butter chicken 🔗 full recipe is on my website link in bio ✨ #butterchicken #tacos';
const PAGE = `<html><script>{"itemStruct":{"desc":"${CAPTION}","video":{"playAddr":"${VIDEO_URL.replace(/\//g, '\\u002F')}","downloadAddr":"https:\\u002F\\u002Fevil.example.com\\u002Fx.mp4"}}}</script></html>`;
const VIDEO = new Uint8Array(4000).fill(7);

/** TikTok as it behaves: the page sets a cookie, and the video refuses requests without it. */
function tiktok(log: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    log.push(url);
    const headers = new Headers(init?.headers);
    if (url.startsWith('https://www.tiktok.com/oembed')) return new Response(JSON.stringify({ title: CAPTION, author_name: 'A Flavorful Bite' }), { headers: { 'content-type': 'application/json' } });
    if (url.startsWith(PAGE_URL)) return new Response(PAGE, { headers: { 'content-type': 'text/html', 'set-cookie': 'tt_chain_token=xyz; Path=/; Secure' } });
    if (url === VIDEO_URL) {
      if (!/tt_chain_token=xyz/.test(headers.get('cookie') ?? '')) return new Response('forbidden', { status: 403 });
      return new Response(VIDEO, { headers: { 'content-type': 'video/mp4' } });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
}

test('captionHasRecipe: a real ingredient list yes; "full recipe on my website", emojis or nothing: no', () => {
  assert.equal(captionHasRecipe(CAPTION), false);
  assert.equal(captionHasRecipe(''), false);
  assert.equal(captionHasRecipe('🔥🔥🔥 #fyp'), false);
  assert.equal(captionHasRecipe('Garlic butter steak bites: 500 g sirloin, 3 tbsp butter, 4 cloves garlic, 1 tbsp olive oil, salt and pepper. Sear 3 minutes.'), true);
});

test('videoAddresses: TikTok CDN addresses only, unescaped', () => {
  assert.deepEqual(videoAddresses(PAGE), [VIDEO_URL]);
});

test('fetchTikTokVideo: sends the page cookie with the video request; null when TikTok refuses', async () => {
  const v = await fetchTikTokVideo(PAGE_URL, tiktok());
  assert.ok(v);
  assert.equal(v!.mimeType, 'video/mp4');
  assert.equal(v!.bytes.byteLength, 4000);
  const refused = (async () => new Response('no', { status: 403 })) as unknown as typeof fetch;
  assert.equal(await fetchTikTokVideo(PAGE_URL, refused), null);
});

test('geminiVideoReader: inline video + JSON schema to generateContent; speech and on-screen text back', async () => {
  let sent: { url: string; headers: Headers; body: Record<string, unknown> } | null = null;
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    sent = { url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) };
    const text = JSON.stringify({ speech: 'Marinate the chicken in yogurt.', on_screen_text: '500 g chicken thighs\n200 g Greek yogurt' });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const out = await geminiVideoReader('test-key', undefined, fake)({ bytes: new Uint8Array([1, 2, 3]), mimeType: 'video/mp4' });
  assert.deepEqual(out, { speech: 'Marinate the chicken in yogurt.', onScreen: '500 g chicken thighs\n200 g Greek yogurt' });
  assert.ok(sent);
  const s = sent as unknown as { url: string; headers: Headers; body: { contents: { parts: Record<string, unknown>[] }[]; generationConfig: Record<string, unknown> } };
  assert.equal(s.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(s.headers.get('x-goog-api-key'), 'test-key');
  assert.deepEqual(s.body.contents[0].parts[0], { inlineData: { mimeType: 'video/mp4', data: toBase64(new Uint8Array([1, 2, 3])) } });
  assert.equal(s.body.generationConfig.responseMimeType, 'application/json');
  assert.ok(s.body.generationConfig.responseJsonSchema);
});

test('videoAsText: labelled sections, nothing when the video had no words', () => {
  assert.equal(videoAsText({ speech: '', onScreen: '' }), '');
  assert.match(videoAsText({ speech: 'Hi', onScreen: '2 eggs' }), /transcript\):\nHi[\s\S]*on screen in the video:\n2 eggs/);
});

/* ---------------- the whole import ---------------- */

const deps = (over: Partial<Deps>): Deps => ({ ai: null, limiter: new MemoryLimiter(), cache: new MemoryCache(), salt: 'test', ...over });
const post = async (d: Deps, body: unknown) => {
  const res = await handle(new Request('http://localhost/import-recipe', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'x-install-id': 'test-install-0000000001' } }), d);
  return (await res.json()) as Record<string, unknown> & { ok: boolean };
};

/** A tiny "Claude": lists the ingredient lines it was given, so we see what reached it. */
const echoAi = (seen: string[]): AiCaller => async (m) => {
  seen.push(m.text);
  const lines = m.text.split('\n').filter((l) => /^\d+ g /.test(l));
  return {
    is_recipe: true, title: 'Crispy Butter Chicken Tacos', description: '', meal_type: 'dinner', category: 'Dinner',
    servings: 4, servings_estimated: true, prep_minutes: 10, cook_minutes: 20, time_estimated: true, tags: [],
    diet: { vegetarian: false, vegan: false, gluten_free: false, dairy_free: false, pork_free: true },
    nutrition_per_serving: { available: false, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, from_source: false },
    ingredients: lines.map((l) => ({ original: l, quantity: Number(l.split(' ')[0]), unit: 'g', name: l.replace(/^\d+ g /, ''), note: '', estimated: false, added_basic: false })),
    steps: [{ text: 'Marinate the chicken thighs in the Greek yogurt, then fry.', ingredient_indexes: [0, 1], timer_seconds: 0, estimated: false }],
  } as Awaited<ReturnType<AiCaller>>;
};

test('caption without the recipe: the video is read and its words reach Claude; ingredients from the screen are kept', async () => {
  const seen: string[] = [];
  let watched = 0;
  const reader: VideoReader = async (v) => {
    watched++;
    assert.equal(v.bytes.byteLength, 4000);
    return { speech: 'Marinate the chicken in yogurt, then fry it.', onScreen: '500 g chicken thighs\n200 g Greek yogurt' };
  };
  const json = await post(deps({ ai: echoAi(seen), fetchImpl: tiktok(), videoReader: reader }), { url: PAGE_URL });
  assert.ok(json.ok, JSON.stringify(json));
  assert.equal(watched, 1);
  assert.match(seen[0], /TikTok caption[\s\S]*Text shown on screen in the video:\n500 g chicken thighs/);
  const names = (json.recipe as { ingredients: { name: string }[] }).ingredients.map((i) => i.name);
  assert.deepEqual(names, ['Chicken thighs', 'Greek yogurt']);
});

test('a caption that has the recipe: the video is never downloaded', async () => {
  const log: string[] = [];
  const reader: VideoReader = async () => assert.fail('should not watch');
  const recipeCaption = 'Steak bites: 500 g sirloin, 30 g butter, 12 g garlic, 15 g olive oil. Sear 3 minutes, add butter and garlic, toss for 1 minute.';
  const f = tiktok(log);
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith('https://www.tiktok.com/oembed') ? new Response(JSON.stringify({ title: recipeCaption, author_name: 'x' }), { headers: { 'content-type': 'application/json' } }) : f(input, init)) as typeof fetch;
  const json = await post(deps({ ai: echoAi([]), fetchImpl, videoReader: reader }), { url: PAGE_URL });
  assert.ok(json.ok, JSON.stringify(json));
  assert.ok(!log.includes(VIDEO_URL));
});

test('TikTok refuses the video: the same friendly "paste the recipe" answer as before, nothing breaks', async () => {
  const f = tiktok();
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).startsWith('https://www.tiktok.com/oembed')) return new Response(JSON.stringify({ title: 'tacos 🌮', author_name: 'x' }), { headers: { 'content-type': 'application/json' } });
    if (String(input) === VIDEO_URL) return new Response('forbidden', { status: 403 });
    return f(input, init);
  }) as typeof fetch;
  const page = (await fetchImpl(PAGE_URL)).ok;
  assert.ok(page);
  // The page's own description is the long caption; make it short too, so nothing has a recipe.
  const shortPage = (async (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(PAGE_URL) ? new Response(PAGE.replace(CAPTION, 'tacos'), { headers: { 'content-type': 'text/html' } }) : fetchImpl(input, init)) as typeof fetch;
  const json = await post(deps({ ai: echoAi([]), fetchImpl: shortPage, videoReader: async () => ({ speech: '', onScreen: '' }) }), { url: PAGE_URL });
  assert.equal(json.ok, false);
  assert.equal(json.code, 'no_text');
});
