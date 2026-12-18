/**
 * Looking at an imported recipe's cover picture: where text was added on top of it, where the dish is,
 * and where faces and hands are. The phone then crops its own copy around the dish, past the text
 * (src/lib/crop.ts, cleanCrop). The picture is never stored; only the boxes go back.
 *
 * Any failure means "no idea": the phone uses its ordinary crop. Runtime-neutral (Deno, Node in tests).
 */
import { DEFAULT_VIDEO_MODEL } from './video.ts';

/** A part of the picture, as fractions from its top left corner (0 to 1). */
export type CoverBox = { x: number; y: number; w: number; h: number };
export type CoverLook = { text: CoverBox[]; food: CoverBox | null; faces: CoverBox[]; hands: CoverBox[] };
/** A JPEG in base64 → what's where in it. */
export type CoverReader = (base64: string, mimeType?: string) => Promise<CoverLook>;

/** Enough for a 768px JPEG. */
export const MAX_COVER_BASE64 = 600 * 1024;

const PROMPT = `This is the cover picture of a cooking video. Find these things in it. Give every box as [ymin, xmin, ymax, xmax], whole numbers from 0 to 1000.
- text: every piece of text ADDED on top of the picture (titles, captions, stickers, usernames, logos), however small or faint. One box per block, covering its background, outline and emoji too. Leave out text printed on real things in the scene (packaging, clothes, newspaper).
- food: one tight box around the food of the main finished dish itself, without the plate, pan or table around it. If there is no finished dish, the main food. Leave it empty if there is no food.
- faces: every person's whole head.
- hands: every hand, with the oven glove, mitt or cloth on it or in it.
Empty lists for what isn't there.`;

const BOX = { type: 'array', items: { type: 'integer' }, minItems: 4, maxItems: 4 };
const SCHEMA = {
  type: 'object',
  properties: { text: { type: 'array', items: BOX }, food: { type: 'array', items: { type: 'integer' } }, faces: { type: 'array', items: BOX }, hands: { type: 'array', items: BOX } },
  required: ['text', 'food', 'faces', 'hands'],
};

/** [ymin, xmin, ymax, xmax] in thousandths → a box in fractions; null when it isn't a real box. */
export function toBox(v: unknown): CoverBox | null {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const [y1, x1, y2, x2] = (v as number[]).map((n) => Math.min(1000, Math.max(0, n)) / 1000);
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return x2 - x1 > 0.004 && y2 - y1 > 0.004 ? { x: r(x1), y: r(y1), w: r(x2 - x1), h: r(y2 - y1) } : null;
}

export function readLook(raw: unknown): CoverLook {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20).map(toBox).filter((b): b is CoverBox => !!b) : []);
  return { text: list(o.text), food: toBox(o.food), faces: list(o.faces), hands: list(o.hands) };
}

/**
 * A second try when there's no answer: a moment after the first one fails (Gemini is busy), or after `again` ms of silence
 * (the first keeps going; whichever answers first wins). Never more than two tries, and never longer than
 * `total` ms, so the phone (10 s) always hears back.
 */
export function withRetry(read: CoverReader, again = 4_000, total = 9_000, pause = 800): CoverReader {
  return (data, mimeType) =>
    new Promise((resolve, reject) => {
      let tries = 0;
      let failed = 0;
      const done = () => {
        clearTimeout(second);
        clearTimeout(end);
      };
      const go = () => {
        if (tries === 2) return;
        tries += 1;
        read(data, mimeType).then(
          (look) => {
            done();
            resolve(look);
          },
          (e) => {
            failed += 1;
            if (failed === 2) {
              done();
              reject(e);
            } else if (tries < 2) {
              clearTimeout(second);
              second = setTimeout(go, pause);
            }
          },
        );
      };
      let second = setTimeout(go, again);
      const end = setTimeout(() => {
        tries = 2;
        done();
        reject(new Error('No answer in time'));
      }, total);
      go();
    });
}

export function geminiCoverReader(apiKey: string, model = DEFAULT_VIDEO_MODEL, fetchImpl: typeof fetch = fetch): CoverReader {
  return async (data, mimeType = 'image/jpeg') => {
    const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ inlineData: { mimeType, data } }, { text: PROMPT }] }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, temperature: 0 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini answered ${res.status}`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return readLook(JSON.parse((json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('')));
  };
}

/** A band of the picture's height with words on it: from `top` to `bottom`, fractions (0 to 1). */
export type TextBand = { top: number; bottom: number };

/**
 * The bands of a cover with a title or caption on it, for Discover: the feed moves such a photo up so the recipe's own name
 * never sits on words (src/lib/reels.ts, liftForText). Narrow bits (a username, a logo) don't count; bands that touch become one.
 */
export function textBands(look: CoverLook, minWidth = 0.25): TextBand[] {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const bands = look.text
    .filter((b) => b.w >= minWidth)
    .map((b) => ({ top: b.y, bottom: b.y + b.h }))
    .sort((a, b) => a.top - b.top);
  const out: TextBand[] = [];
  for (const b of bands) {
    const last = out[out.length - 1];
    if (last && b.top <= last.bottom + 0.01) last.bottom = Math.max(last.bottom, b.bottom);
    else out.push({ ...b });
  }
  return out.slice(0, 6).map((b) => ({ top: r(b.top), bottom: r(Math.min(1, b.bottom)) }));
}
