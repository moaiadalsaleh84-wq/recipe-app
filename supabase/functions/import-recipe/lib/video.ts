/**
 * Reading a TikTok video itself, for when its caption has no recipe ("full recipe on my website",
 * just emojis, or nothing at all): what is said in it, and the text shown on screen.
 *
 * 1. Open the video's page like a browser and take the video address plus the cookies TikTok
 *    hands out (the video file refuses requests without them).
 * 2. Download the video (at most MAX_VIDEO_BYTES; kept in memory only, never stored).
 * 3. Gemini watches it: the speech, written out, and every piece of on-screen text.
 *
 * Every step can fail (TikTok often refuses servers): then the import falls back to asking for the
 * recipe text, exactly as before. Runtime-neutral (Deno on Supabase, Node in tests).
 */
import { BROWSER_UA } from './http.ts';

type Fetcher = typeof fetch;

/** Gemini's limit for a video sent inline is a 20 MB request; base64 adds a third. */
export const MAX_VIDEO_BYTES = 14 * 1024 * 1024;
const PAGE_TIMEOUT_MS = 12_000;
const VIDEO_TIMEOUT_MS = 25_000;
/** The cheapest current Gemini model that takes video (audio and pictures). Override with VIDEO_MODEL. */
export const DEFAULT_VIDEO_MODEL = 'gemini-3.5-flash-lite';

export type VideoText = { speech: string; onScreen: string };
/** Video bytes → what's said and what's written in it. */
export type VideoReader = (video: { bytes: Uint8Array; mimeType: string }) => Promise<VideoText>;

/* ---------------- does the caption hold a recipe? ---------------- */

const AMOUNT = /\b\d+(?:[.,/]\d+)?\s*(?:g|grams?|kg|ml|l|litres?|liters?|cups?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|cloves?|cans?|slices?|pinch)\b|[½¼¾⅓⅔]/gi;

/**
 * True when a caption plausibly contains the recipe: long enough, with at least three amounts
 * ("200 g", "2 tbsp", "½"). "Crispy butter chicken tacos 🌮 full recipe on my website" is not.
 */
export function captionHasRecipe(caption: string): boolean {
  if (caption.trim().length < 80) return false;
  return (caption.match(AMOUNT) ?? []).length >= 3;
}

/* ---------------- getting the video ---------------- */

const VIDEO_HOST = /(^|\.)(tiktok\.com|tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|tiktokv\.com|ibytedtos\.com|byteoversea\.com|muscdn\.com)$/i;

/** "https://v16…" as written inside TikTok's page JSON → a normal URL. */
function unescapeJson(s: string): string {
  try {
    return JSON.parse(`"${s}"`) as string;
  } catch {
    return s.replace(/\\u002F/gi, '/');
  }
}

/** The playable video addresses in a TikTok page, best first (the watermark-free play address first). */
export function videoAddresses(html: string): string[] {
  const out: string[] = [];
  for (const key of ['playAddr', 'downloadAddr']) {
    for (const m of html.matchAll(new RegExp(`"${key}":"([^"]+)"`, 'g'))) {
      const url = unescapeJson(m[1]);
      try {
        const u = new URL(url);
        if (u.protocol === 'https:' && VIDEO_HOST.test(u.hostname) && !out.includes(url)) out.push(url);
      } catch {
        // not a URL
      }
    }
  }
  return out;
}

/** "name=value" pairs from a response's Set-Cookie headers, joined for a Cookie header. */
function cookiesFrom(res: Response): string {
  const h = res.headers as Headers & { getSetCookie?: () => string[] };
  const list = typeof h.getSetCookie === 'function' ? h.getSetCookie() : (res.headers.get('set-cookie') ?? '').split(/,(?=\s*[\w-]+=)/);
  return list
    .map((c) => c.split(';')[0].trim())
    .filter((c) => /^[\w-]+=/.test(c))
    .join('; ');
}

async function withTimeout<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function readBytes(res: Response, cap: number): Promise<Uint8Array | null> {
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > cap) return null;
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.byteLength > cap ? null : buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      return null; // too long a video: not worth reading half of it
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return all;
}

/**
 * Downloads a TikTok video from its page address (tiktok.com/@user/video/123). Null when TikTok
 * refuses, the page has no video (a photo post), or the video is too big.
 */
export async function fetchTikTokVideo(videoPageUrl: string, fetchImpl: Fetcher = fetch): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  try {
    const page = await withTimeout(PAGE_TIMEOUT_MS, (signal) =>
      fetchImpl(videoPageUrl, { signal, redirect: 'follow', headers: { 'user-agent': BROWSER_UA, accept: 'text/html', 'accept-language': 'en-US,en;q=0.9' } }),
    );
    if (!page.ok) return null;
    const cookie = cookiesFrom(page);
    const html = await page.text();
    for (const address of videoAddresses(html).slice(0, 2)) {
      const res = await withTimeout(VIDEO_TIMEOUT_MS, (signal) =>
        fetchImpl(address, { signal, redirect: 'follow', headers: { 'user-agent': BROWSER_UA, referer: 'https://www.tiktok.com/', ...(cookie ? { cookie } : {}) } }),
      ).catch(() => null);
      if (!res?.ok) continue;
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
      if (type && !type.startsWith('video/')) continue;
      const bytes = await readBytes(res, MAX_VIDEO_BYTES);
      if (bytes && bytes.byteLength > 1000) return { bytes, mimeType: type || 'video/mp4' };
    }
    return null;
  } catch {
    return null;
  }
}

/* ---------------- Gemini watches it ---------------- */

/** Bytes → base64 in any runtime (chunked, so a 10 MB video doesn't overflow the call stack). */
export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

const VIDEO_PROMPT = `This is a short cooking video. Write down exactly what is in it, nothing else:
- speech: everything that is said, word for word, in the language spoken. Empty if nobody speaks (music only).
- on_screen_text: every piece of text shown on screen (ingredient lists, amounts, temperatures, times, step captions), in the order it appears, one item per line. Leave out usernames, hashtags and app buttons.
Do not add, guess or complete anything that is not said or shown.`;

const VIDEO_SCHEMA = {
  type: 'object',
  properties: { speech: { type: 'string' }, on_screen_text: { type: 'string' } },
  required: ['speech', 'on_screen_text'],
};

export function geminiVideoReader(apiKey: string, model = DEFAULT_VIDEO_MODEL, fetchImpl: Fetcher = fetch): VideoReader {
  return async ({ bytes, mimeType }) => {
    const res = await withTimeout(60_000, (signal) =>
      fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ inlineData: { mimeType, data: toBase64(bytes) } }, { text: VIDEO_PROMPT }] }],
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: VIDEO_SCHEMA, temperature: 0 },
        }),
      }),
    );
    if (!res.ok) throw new Error(`Gemini answered ${res.status}`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    const out = JSON.parse(text) as { speech?: unknown; on_screen_text?: unknown };
    const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 8000) : '');
    return { speech: clean(out.speech), onScreen: clean(out.on_screen_text) };
  };
}

/** The video's words as source text for Claude (empty when it had none). */
export function videoAsText(v: VideoText): string {
  return [v.speech && `Said in the video (transcript):\n${v.speech}`, v.onScreen && `Text shown on screen in the video:\n${v.onScreen}`].filter(Boolean).join('\n\n');
}
