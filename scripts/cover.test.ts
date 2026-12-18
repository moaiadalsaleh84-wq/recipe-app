/** Cover pictures: reading the boxes, the server's answer, and cropping past the text. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanCrop, foodCrop, type CoverLook, type Rect } from '../src/lib/crop.ts';
import { handle, type Deps } from '../supabase/functions/import-recipe/lib/handler.ts';
import { readLook, toBox, withRetry } from '../supabase/functions/import-recipe/lib/cover.ts';

const W = 720;
const H = 1280;
const look = (p: Partial<CoverLook>): CoverLook => ({ text: [], food: { x: 0.1, y: 0.3, w: 0.8, h: 0.4 }, faces: [], hands: [], ...p });
const overlaps = (r: Rect, b: { x: number; y: number; w: number; h: number }) => r.originX < (b.x + b.w) * W && r.originX + r.width > b.x * W && r.originY < (b.y + b.h) * H && r.originY + r.height > b.y * H;

test('boxes: Gemini’s thousandths become fractions, nonsense is dropped', () => {
  assert.deepEqual(toBox([100, 200, 300, 600]), { x: 0.2, y: 0.1, w: 0.4, h: 0.2 });
  assert.equal(toBox([300, 200, 100, 600]), null);
  assert.equal(toBox(['a', 1, 2, 3]), null);
  assert.deepEqual(readLook(null), { text: [], food: null, faces: [], hands: [] });
});

test('a clean cover keeps its ordinary crop', () => {
  assert.equal(cleanCrop(W, H, 4 / 5, look({}), foodCrop(W, H)), null);
});

test('text under the dish is cropped out, the dish stays', () => {
  const text = { x: 0.2, y: 0.72, w: 0.6, h: 0.08 };
  for (const aspect of [4 / 5, 4 / 3, 1]) {
    const r = cleanCrop(W, H, aspect, look({ text: [text] }), foodCrop(W, H, aspect));
    if (!r) continue; // the ordinary crop was clean already
    assert.equal(overlaps(r, text), false);
    assert.ok(Math.abs(r.width / r.height - aspect) < 0.02);
    assert.ok(Math.min(r.width, r.height) >= 355 && r.originX >= 0 && r.originY >= 0 && r.originX + r.width <= W && r.originY + r.height <= H);
  }
  assert.ok(cleanCrop(W, H, 4 / 5, look({ text: [text] }), foodCrop(W, H)));
});

test('text right across the dish: the ordinary crop', () => {
  assert.equal(cleanCrop(W, H, 4 / 5, look({ text: [{ x: 0, y: 0.4, w: 1, h: 0.2 }] }), foodCrop(W, H)), null);
  assert.equal(cleanCrop(W, H, 4 / 5, look({ food: null, text: [{ x: 0, y: 0.5, w: 1, h: 0.1 }] }), foodCrop(W, H)), null);
});

test('no dish found: still cropped past the text, close to the ordinary crop; no text means no change', () => {
  const text = { x: 0.2, y: 0.18, w: 0.6, h: 0.08 };
  const usual = foodCrop(W, H);
  assert.ok(overlaps(usual, text));
  const r = cleanCrop(W, H, 4 / 5, look({ food: null, text: [text] }), usual);
  assert.ok(r && !overlaps(r, text));
  assert.ok(r.width >= usual.width * 0.6);
  assert.equal(cleanCrop(W, H, 4 / 5, look({ food: null }), usual), null);
});

test('never worse: not too zoomed, not too few pixels, no extra hands', () => {
  const usual = foodCrop(W, H);
  // Text through the lower half of the dish: what's left would be a tight close-up.
  assert.equal(cleanCrop(W, H, 4 / 5, look({ food: { x: 0.2, y: 0.35, w: 0.6, h: 0.3 }, text: [{ x: 0.1, y: 0.2, w: 0.8, h: 0.1 }, { x: 0.1, y: 0.5, w: 0.8, h: 0.1 }] }), usual), null);
  // The same picture, with and without a hand just outside the ordinary crop.
  const text = { x: 0.2, y: 0.72, w: 0.6, h: 0.08 };
  const hand = { x: 0, y: 0, w: 1, h: 0.25 };
  const r = cleanCrop(W, H, 4 / 5, look({ text: [text], hands: [hand] }), usual);
  if (r) assert.ok(Math.max(0, 0.25 * H - r.originY) / r.height <= Math.max(0, 0.25 * H - usual.originY) / usual.height + 0.09);
});

test('Gemini: one more try when it fails or stays silent, then it gives up', async () => {
  const answer = look({});
  const run = (tries: (() => Promise<CoverLook>)[], again = 20, total = 80) => {
    let n = 0;
    const p = withRetry(() => tries[n++]?.() ?? Promise.reject(new Error('a third try')), again, total, 5)('x');
    return { p, count: () => n };
  };
  const fail = () => Promise.reject(new Error('503'));
  const silent = () => new Promise<CoverLook>(() => {});
  const ok = () => Promise.resolve(answer);
  const first = run([ok]);
  assert.equal(await first.p, answer);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(first.count(), 1);
  assert.equal(await run([fail, ok]).p, answer);
  assert.equal(await run([silent, ok]).p, answer);
  await assert.rejects(run([fail, fail]).p, /503/);
  await assert.rejects(run([silent, silent]).p, /in time/);
});

const deps = (extra: Partial<Deps> = {}): Deps => ({ ai: null, salt: 's', cache: null, limiter: { hit: async () => ({ allowed: true, count: 1, resetIn: 60 }) }, coverReader: async () => look({}), ...extra }) as Deps;
const ask = (cover: string, d: Deps) => handle(new Request('https://x.test', { method: 'POST', headers: { 'x-install-id': 'test-install-id-0001' }, body: JSON.stringify({ cover }) }), d);
const JPEG = '/9j/' + 'A'.repeat(100_000);

test('server: a picture comes back as boxes; junk, limits and failures are refused', async () => {
  const ok = await ask(JPEG, deps());
  assert.equal(ok.status, 200);
  assert.ok(((await ok.json()) as { look: CoverLook }).look.food);
  assert.equal((await ask('hello', deps())).status, 400);
  assert.equal((await ask('/9j/' + 'A'.repeat(700_000), deps())).status, 400);
  assert.equal((await ask(JPEG, deps({ coverReader: null }))).status, 503);
  assert.equal((await ask(JPEG, deps({ limiter: { hit: async () => ({ allowed: false, count: 9, resetIn: 60 }) } as Deps['limiter'] }))).status, 429);
  assert.equal((await ask(JPEG, deps({ coverReader: async () => { throw new Error('no'); } }))).status, 503);
});

test('textBands: only wide text counts, touching lines become one band', async () => {
  const { textBands } = await import('../supabase/functions/import-recipe/lib/cover.ts');
  const look = { text: [{ x: 0.1, y: 0.5, w: 0.3, h: 0.05 }, { x: 0.1, y: 0.1, w: 0.8, h: 0.1 }, { x: 0.1, y: 0.205, w: 0.5, h: 0.05 }, { x: 0.7, y: 0.9, w: 0.1, h: 0.03 }], food: null, faces: [], hands: [] };
  assert.deepEqual(textBands(look), [{ top: 0.1, bottom: 0.255 }, { top: 0.5, bottom: 0.55 }]);
  assert.deepEqual(textBands({ ...look, text: [] }), []);
});
