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

/**
 * The best crop of this shape with no added text in it, as much of the dish as possible and no faces.
 * Null when the ordinary crop (`usual`) is already fine, or when nothing clean is worth showing (text
 * right across the dish): the ordinary crop is used then. Never smaller than 360px on its short side.
 */
export function cleanCrop(width: number, height: number, aspect: number, look: CoverLook, usual: Rect): Rect | null {
  const { food } = look;
  if (!food) return null;
  const text = look.text.map((b) => padded(b));
  const judge = (c: CropFrac) => {
    if (text.some((b) => shown(c, b) > 0)) return null;
    const dish = shown(c, food);
    const fills = shown(food, c);
    const faces = look.faces.reduce((n, b) => n + shown(c, b), 0);
    const hands = look.hands.reduce((n, b) => n + shown(c, b), 0);
    // How far the part of the dish you see sits from the middle of the crop (0 to 1).
    const mid = (from: number, to: number, start: number, size: number) => Math.abs(((Math.max(from, start) + Math.min(to, start + size)) / 2 - (start + size / 2)) / (size / 2));
    const off = mid(food.x, food.x + food.w, c.x, c.w) + mid(food.y, food.y + food.h, c.y, c.h);
    return { dish, fills, faces, score: dish + 0.5 * fills - 0.9 * off - 1.5 * faces - 0.15 * hands + 0.25 * c.w };
  };
  const frac = (r: Rect): CropFrac => ({ x: r.originX / width, y: r.originY / height, w: r.width / width, h: r.height / height });
  const now = judge(frac(usual));
  if (now && now.faces < 0.1 && now.dish > 0.6) return null;

  const full = centerCrop(width, height, aspect);
  const smallest = Math.min(1, 360 / Math.min(full.width, full.height));
  let best: { rect: Rect; score: number } | null = null;
  const STEPS = 24;
  for (let z = 1; z >= smallest - 0.001; z -= 0.04) {
    const w = Math.round(full.width * z);
    const h = Math.round(full.height * z);
    for (let i = 0; i <= STEPS; i++) {
      for (let j = 0; j <= STEPS; j++) {
        const rect = { originX: Math.round(((width - w) * i) / STEPS), originY: Math.round(((height - h) * j) / STEPS), width: w, height: h };
        const s = judge(frac(rect));
        // Enough of the dish, and enough food in the frame (never just the pan).
        if (s && s.dish >= 0.3 && s.fills >= 0.35 && (!best || s.score > best.score)) best = { rect, score: s.score };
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
