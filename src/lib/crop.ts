/**
 * Centered crop rectangles for imported pictures. Pure (no app imports), so it's tested in plain Node.
 */
export type Rect = { originX: number; originY: number; width: number; height: number };

/** The largest rectangle with this aspect ratio (width / height) that fits the image, centered. */
export function centerCrop(width: number, height: number, aspect: number): Rect {
  let w = width;
  let h = Math.round(width / aspect);
  if (h > height) {
    h = height;
    w = Math.round(height * aspect);
  }
  return { originX: Math.floor((width - w) / 2), originY: Math.floor((height - h) / 2), width: w, height: h };
}

/**
 * The food crop for a card (4:5 by default) from a video frame or photo with burned-in text: the
 * largest crop of that shape, then zoomed in a little on tall frames (TikTok, Reels, Shorts put
 * captions at the top and bottom) and centred just below the middle, where the dish usually is.
 */
export function foodCrop(width: number, height: number, aspect = 4 / 5): Rect {
  const tall = height / width > 1.3;
  const zoom = tall ? 1.12 : 1;
  const base = centerCrop(width, height, aspect);
  const w = Math.round(base.width / zoom);
  const h = Math.round(base.height / zoom);
  const cy = tall ? 0.53 : 0.5;
  const originX = Math.floor((width - w) / 2);
  const originY = Math.min(height - h, Math.max(0, Math.round(height * cy - h / 2)));
  return { originX, originY, width: w, height: h };
}

/** What the server found in a cover picture (supabase/functions/import-recipe/lib/cover.ts): boxes in fractions (0–1). */
export type CoverLook = { text: CropFrac[]; food: CropFrac | null; faces: CropFrac[]; hands: CropFrac[] };

/** How much of box `b` the part `a` shows (0–1). */
const shown = (a: CropFrac, b: CropFrac) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / (b.w * b.h) : 0;
};
/** A little air around text: the boxes are never exact. */
const padded = (b: CropFrac, by = 0.015): CropFrac => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });

/** A new crop is only used when it isn't worse than the ordinary one: */
const NOT_WORSE = {
  /** not zoomed in further than this (its width against the ordinary crop's), */
  zoom: 0.6,
  /** not blurry: at least this many pixels on its short side, */
  pixels: 400,
  /** at least this much of the dish you saw before (no dish found: of the whole ordinary crop), */
  dish: 0.45,
  /** and the dish not pushed to the edge (0 = in the middle, 1 = at the edge). */
  off: 0.45,
};
/** How much of the picture hands, gloves or faces may take up, when they took up `was` before: none may appear, and more only if they hold the food. */
const peopleAllowed = (was: number) => (was < 0.01 ? 0.01 : was + (was > 0.5 ? 0.2 : 0.08));

/**
 * The best crop of this shape with no added text in it, as much of the dish as possible and no faces.
 * When no dish was found: the text-free crop closest to the ordinary one. Null when the ordinary crop
 * (`usual`) is already fine, or when every clean crop would look worse (NOT_WORSE): it's used as it is then.
 */
export function cleanCrop(width: number, height: number, aspect: number, look: CoverLook, usual: Rect): Rect | null {
  const { food } = look;
  const text = look.text.map((b) => padded(b));
  const frac = (r: Rect): CropFrac => ({ x: r.originX / width, y: r.originY / height, w: r.width / width, h: r.height / height });
  const before = frac(usual);
  /** How much of the crop these boxes fill. */
  const share = (c: CropFrac, boxes: CropFrac[]) => boxes.reduce((n, b) => n + shown(b, c), 0);
  const was = { hands: share(before, look.hands), faces: share(before, look.faces), dish: food ? shown(before, food) : 1 };
  const judge = (c: CropFrac) => {
    if (text.some((b) => shown(c, b) > 0)) return null;
    const faces = look.faces.reduce((n, b) => n + shown(c, b), 0);
    const hands = look.hands.reduce((n, b) => n + shown(c, b), 0);
    // No dish to aim for: stay as close as possible to what the ordinary crop shows.
    if (!food) return { dish: shown(c, before), fills: 1, off: 0, faces, score: shown(c, before) + shown(before, c) - 1.5 * faces - 0.15 * hands };
    const dish = shown(c, food);
    const fills = shown(food, c);
    // How far the part of the dish you see sits from the middle of the crop (0 to 1).
    const mid = (from: number, to: number, start: number, size: number) => Math.abs(((Math.max(from, start) + Math.min(to, start + size)) / 2 - (start + size / 2)) / (size / 2));
    const offX = mid(food.x, food.x + food.w, c.x, c.w);
    const offY = mid(food.y, food.y + food.h, c.y, c.h);
    return { dish, fills, faces, off: Math.max(offX, offY), score: dish + 0.5 * fills - 0.9 * (offX + offY) - 1.5 * faces - 0.15 * hands + 0.25 * c.w };
  };
  const now = judge(before);
  // No text in it: without a dish to aim for there's nothing to improve.
  if (now && (!food || (now.faces < 0.1 && now.dish > 0.6))) return null;

  const full = centerCrop(width, height, aspect);
  const smallest = Math.max((usual.width * NOT_WORSE.zoom) / full.width, NOT_WORSE.pixels / Math.min(full.width, full.height));
  let best: { rect: Rect; score: number } | null = null;
  const STEPS = 24;
  for (let z = 1; z >= smallest - 0.001; z -= 0.04) {
    const w = Math.round(full.width * z);
    const h = Math.round(full.height * z);
    for (let i = 0; i <= STEPS; i++) {
      for (let j = 0; j <= STEPS; j++) {
        const rect = { originX: Math.round(((width - w) * i) / STEPS), originY: Math.round(((height - h) * j) / STEPS), width: w, height: h };
        const c = frac(rect);
        const s = judge(c);
        // Enough of the dish, and enough food in the frame (never just the pan).
        const good = s && s.dish >= 0.3 && s.fills >= 0.35 && s.dish >= was.dish * NOT_WORSE.dish && s.off <= NOT_WORSE.off;
        if (good && (!best || s.score > best.score) && share(c, look.hands) <= peopleAllowed(was.hands) && share(c, look.faces) <= peopleAllowed(was.faces)) best = { rect, score: s.score };
        if (h === height) break;
      }
      if (w === width) break;
    }
  }
  // A small gain isn't worth a tighter, softer picture.
  return best && (!now || best.score > now.score + 0.15) ? best.rect : null;
}

/** True when a picture is too small to look sharp on a card (shorter side under 360px). */
export const isLowResolution = (width: number, height: number) => Math.min(width, height) < 360;

/**
 * A sharper version of a known thumbnail link, if there is one: YouTube's small thumbnails
 * (default, mq, hq, sd) have a 1280px "maxres" frame of the same video.
 */
export function sharperFrameUrl(url: string): string | null {
  const m = url.match(/^(https:\/\/i\d?\.ytimg\.com\/vi(?:_webp)?\/[\w-]+\/)(default|mqdefault|hqdefault|sddefault)(\.jpg|\.webp)/);
  return m ? `${m[1]}maxresdefault${m[3]}` : null;
}

/** Compression levels tried in turn until a WebP is under the size limit. */
export const WEBP_QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4] as const;
/** Imported pictures are kept under 300 KB each. */
export const MAX_PICTURE_BYTES = 300 * 1024;

/** A crop as fractions of the photo (0–1): which part a 4:3 card shows. */
export type CropFrac = { x: number; y: number; w: number; h: number };

/**
 * The 4:3 part of a photo with aspect `aspect` (width / height), zoomed in `zoom` times (1 = as big
 * as fits), centered on (cx, cy) as fractions. Always inside the photo.
 */
export function cardCrop(aspect: number, zoom: number, cx = 0.5, cy = 0.5, frame = 4 / 3): CropFrac {
  const z = Math.max(1, zoom);
  let w = aspect > frame ? frame / aspect : 1;
  let h = aspect > frame ? 1 : aspect / frame;
  w /= z;
  h /= z;
  const clamp = (v: number, size: number) => Math.min(1 - size, Math.max(0, v - size / 2));
  const r = (v: number) => Math.round(v * 10000) / 10000;
  return { x: r(clamp(cx, w)), y: r(clamp(cy, h)), w: r(w), h: r(h) };
}

/** The crop moved by a drag of (dx, dy) points on a frame `frameWidth` wide (the photo follows the finger). */
export function dragCrop(c: CropFrac, dx: number, dy: number, frameWidth: number, frame = 4 / 3): CropFrac {
  const frameHeight = frameWidth / frame;
  const cx = c.x + c.w / 2 - (dx / frameWidth) * c.w;
  const cy = c.y + c.h / 2 - (dy / frameHeight) * c.h;
  const x = Math.min(1 - c.w, Math.max(0, cx - c.w / 2));
  const y = Math.min(1 - c.h, Math.max(0, cy - c.h / 2));
  return { ...c, x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 };
}
