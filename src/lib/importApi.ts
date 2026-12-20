/**
 * Talks to the recipe import backend. The AI key lives on the server; the app only sends the
 * link or text, plus a random install id used for rate limiting (see the Privacy screen).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { IMPORT_URL } from '../config';
import { categories, dietTags, type Category, type DietFlags, type DietTag, type ImportSource, type Ingredient, type Recipe } from '../data/mock';
import type { CoverLook } from './crop';
import { aisleFor } from './parseIngredient';

/* Same shapes as supabase/functions/import-recipe/lib/types.ts. Keep in sync. */
export type MissingField = 'title' | 'ingredients' | 'steps' | 'amounts' | 'servings' | 'minutes';
export type SourceKind = 'website' | 'tiktok' | 'instagram' | 'youtube' | 'text';
/** Who made the recipe (from oEmbed, or the website's name). See supabase/.../types.ts. */
export type SourceCredit = { handle: string | null; profileUrl: string | null; siteName: string | null };
export type ImportedIngredient = {
  amount: number | null;
  unit: string;
  name: string;
  original: string;
  /** "i1", used by stepMeta (import v2). */
  id?: string;
  note?: string;
  /** Amount (or the whole basic) suggested, not in the source. */
  estimated?: boolean;
};
export type ImportedStepMeta = { ingredientIds: string[]; timerSeconds: number | null; estimated: boolean };
export type EstimatedParts = { servings: boolean; time: boolean; steps: boolean; amounts: boolean; ingredients: boolean };
export type ImportedRecipe = {
  title: string;
  servings: number | null;
  minutes: number | null;
  ingredients: ImportedIngredient[];
  steps: string[];
  category: Category | null;
  tags: DietTag[];
  nutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    estimated: true;
    basis: 'source' | 'ai';
    servingSize?: string;
    breakdown?: { name: string; calories: number }[];
  } | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  /* Import v2 (the server may be older: all optional). */
  description?: string;
  mealType?: string | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  stepMeta?: ImportedStepMeta[];
  diet?: DietFlags | null;
  estimated?: EstimatedParts;
};
export type ImportSuccess = {
  ok: true;
  status: 'complete' | 'partial';
  recipe: ImportedRecipe;
  missing: MissingField[];
  warnings: string[];
  source: { kind: SourceKind; host: string | null; usedStructuredData: boolean; usedAi: boolean; credit?: SourceCredit | null; /** Read without the AI (see roughImport.ts). */ rough?: boolean };
};
export type ImportFailure = {
  ok: false;
  code: 'invalid_input' | 'rate_limited' | 'daily_cap' | 'fetch_failed' | 'blocked' | 'no_text' | 'not_a_recipe' | 'ai_unavailable' | 'setup' | 'server_error' | 'offline' | 'timeout' | 'not_configured' | 'cancelled' | 'incomplete';
  message: string;
  retryAfter?: number;
  partial?: { title?: string; sourceUrl?: string; text?: string; imageUrl?: string; credit?: SourceCredit };
  source?: { kind: SourceKind; host: string | null };
};
export type ImportResponse = ImportSuccess | ImportFailure;

/** Fewer than this many ingredients, or steps, and an import has failed (it never saves or publishes). */
export const MIN_INGREDIENTS = 3;
export const MIN_STEPS = 2;
/** What the import screen says when only part of a recipe came through. */
export const INCOMPLETE_MESSAGE = 'We couldn’t get the full recipe from this video. Paste the recipe text or try another link.';

/** Too little came through to cook from: fewer than 3 ingredients or fewer than 2 steps. */
export function isIncompleteRecipe(r: { ingredients: readonly unknown[]; steps: readonly unknown[] }) {
  return r.ingredients.length < MIN_INGREDIENTS || r.steps.length < MIN_STEPS;
}

/** An import that came back with too little, as a failure (keeps the title, link, photo and creator for "Type it yourself"). */
export function incompleteFailure(res: ImportSuccess): ImportFailure {
  const r = res.recipe;
  return {
    ok: false,
    code: 'incomplete',
    message: INCOMPLETE_MESSAGE,
    partial: { title: r.title ?? undefined, sourceUrl: r.sourceUrl ?? undefined, imageUrl: r.imageUrl ?? undefined, credit: res.source.credit ?? undefined },
    source: { kind: res.source.kind, host: res.source.host },
  };
}

const INSTALL_KEY = 'pantry-pop-install-id';
let installId: string | null = null;

/** A random id for this install. Not linked to the person; only used for rate limits. */
export async function getInstallId() {
  if (installId) return installId;
  try {
    installId = await AsyncStorage.getItem(INSTALL_KEY);
  } catch {
    // storage unavailable: a fresh id per launch is fine
  }
  if (!installId) {
    const rand = () => Math.random().toString(36).slice(2, 10);
    installId = `pp-${rand()}${rand()}${rand()}`;
    AsyncStorage.setItem(INSTALL_KEY, installId).catch(() => {});
  }
  return installId;
}

export const importIsConfigured = () => !!IMPORT_URL;

/** The built-in example ("Try an example" on Home): imports in one tap, with no network. */
export const EXAMPLE_URL = 'https://example.com/pantry-pop/garlic-tomato-pasta';
const ing = (amount: number | null, unit: string, name: string): ImportedIngredient => ({ amount, unit, name, original: [amount, unit, name].filter(Boolean).join(' ') });
const EXAMPLE: ImportSuccess = {
  ok: true,
  status: 'complete',
  recipe: {
    title: '15-Minute Garlic Tomato Pasta',
    servings: 2,
    minutes: 15,
    ingredients: [
      ing(200, 'g', 'Spaghetti'),
      ing(3, '', 'Garlic cloves'),
      ing(400, 'g', 'Tomatoes'),
      ing(2, 'tbsp', 'Olive oil'),
      ing(30, 'g', 'Parmesan'),
      ing(1, 'handful', 'Basil'),
    ],
    steps: [
      'Boil the spaghetti in well-salted water until just tender, about 9 minutes. Save a mug of the pasta water.',
      'Meanwhile, warm the olive oil in a big pan and gently fry the sliced garlic for 1 minute.',
      'Add the chopped tomatoes with a pinch of salt and cook for 5 minutes until saucy.',
      'Toss in the spaghetti with a splash of pasta water. Finish with parmesan and torn basil.',
    ],
    category: 'Dinner',
    tags: ['Vegetarian'],
    nutrition: { calories: 560, protein: 19, carbs: 82, fat: 17, estimated: true, basis: 'ai' },
    imageUrl: null,
    sourceUrl: EXAMPLE_URL,
  },
  missing: [],
  warnings: [],
  source: { kind: 'website', host: 'example.com', usedStructuredData: true, usedAi: false, credit: { handle: null, profileUrl: null, siteName: 'Brio example' } },
};

const TIMEOUT_MS = 75_000;

/** Never throws: every outcome is an ImportResponse the UI can show. */
export async function importRecipe(input: { url?: string; text?: string }, signal?: AbortSignal): Promise<ImportResponse> {
  if (input.url === EXAMPLE_URL) {
    await new Promise((r) => setTimeout(r, 700)); // a short beat, so it feels like it read something
    return EXAMPLE;
  }
  if (!IMPORT_URL) {
    return { ok: false, code: 'not_configured', message: 'Recipe import isn’t connected in this build yet. You can still write the recipe yourself.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), TIMEOUT_MS);
  const onCancel = () => controller.abort('cancelled');
  signal?.addEventListener('abort', onCancel);
  try {
    const res = await fetch(IMPORT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-install-id': await getInstallId() },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => null)) as ImportResponse | null;
    if (body && typeof body === 'object' && 'ok' in body) return body;
    return { ok: false, code: 'server_error', message: `The import server answered oddly (${res.status}). Try again in a moment.` };
  } catch {
    if (controller.signal.aborted) {
      return controller.signal.reason === 'cancelled'
        ? { ok: false, code: 'cancelled', message: 'Import cancelled.' }
        : { ok: false, code: 'timeout', message: 'That took too long. Try again, or paste the recipe text instead.' };
    }
    return { ok: false, code: 'offline', message: 'No internet right now. Your saved recipes still work.' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCancel);
  }
}

/** The picture, creator and full link of a link, right away (no AI, not counted as an import). */
export type ImportPreview = { kind: SourceKind; sourceUrl: string; title: string | null; imageUrl: string | null; credit: SourceCredit | null };

/** Never throws: null when there's no preview (no server, offline, not a link). */
export async function importPreview(url: string, signal?: AbortSignal): Promise<ImportPreview | null> {
  if (!IMPORT_URL || url === EXAMPLE_URL) return null;
  try {
    const res = await fetch(IMPORT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-install-id': await getInstallId() },
      body: JSON.stringify({ url, preview: true }),
      signal,
    });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; preview?: ImportPreview | null } | null;
    return body?.ok && body.preview ? body.preview : null;
  } catch {
    return null;
  }
}

/* ---------------- nutrition, counted again ---------------- */

/** Serving size and breakdown from the server's nutrition, as recipe fields. */
export function nutritionExtras(n: ImportedRecipe['nutrition'] | null | undefined): Pick<Recipe, 'servingSize' | 'nutritionBreakdown'> {
  return {
    ...(n?.servingSize ? { servingSize: n.servingSize } : {}),
    ...(n?.breakdown?.length ? { nutritionBreakdown: n.breakdown } : {}),
  };
}

/**
 * A saved import's nutrition worked out again with the current counting rules (frying oil only
 * what's absorbed, dips counted and listed). Returns the fields to save, or null.
 */
export async function recountNutrition(recipe: Recipe, signal?: AbortSignal): Promise<Partial<Recipe> | null> {
  if (!IMPORT_URL || !recipe.ingredients.length) return null;
  try {
    const res = await fetch(IMPORT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-install-id': await getInstallId() },
      body: JSON.stringify({
        nutrition: {
          title: recipe.title,
          servings: recipe.servings,
          ingredients: recipe.ingredients.map((i) => [i.quantity ?? '', i.unit, i.name, i.note ? `(${i.note})` : ''].filter((x) => x !== '').join(' ')),
          steps: recipe.steps,
          source: recipe.description ?? '',
        },
      }),
      signal,
    });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; nutrition?: ImportedRecipe['nutrition'] } | null;
    const n = body?.ok ? body.nutrition : null;
    if (!n) return null;
    return {
      calories: n.calories,
      nutrition: { protein: n.protein, carbs: n.carbs, fat: n.fat },
      servingSize: n.servingSize,
      nutritionBreakdown: n.breakdown,
    };
  } catch {
    return null;
  }
}

/* ---------------- TikTok, asked from the phone ---------------- */

export type PhoneOembed = { sourceUrl: string; imageUrl: string | null; credit: SourceCredit | null };

/** "@crispykitchen" from a TikTok profile or video link, else null. */
export function tikTokHandle(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const m = new URL(link).pathname.match(/^\/(@[\w.-]+)(?:\/|$)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}

/** The creator from a TikTok oEmbed answer (or the video link), never an empty name. */
export function creditFromOembed(o: Record<string, unknown> | null, videoUrl: string): SourceCredit | null {
  const authorUrl = typeof o?.author_url === 'string' && /^https:\/\//.test(o.author_url) ? o.author_url : null;
  const handle = tikTokHandle(authorUrl) ?? tikTokHandle(videoUrl);
  if (!handle) return null;
  return { handle, profileUrl: authorUrl ?? `https://www.tiktok.com/${handle}`, siteName: null };
}

/**
 * TikTok often refuses its oEmbed to servers but answers phones. When the server got no picture or
 * creator, the app asks TikTok itself: https://www.tiktok.com/oembed?url=<full video link>.
 * Share links (vm.tiktok.com/…) are first followed to the full link. null when TikTok says nothing.
 */
export async function phoneOembed(link: string, signal?: AbortSignal): Promise<PhoneOembed | null> {
  try {
    let videoUrl = link.trim();
    if (!/\/(video|photo)\//.test(videoUrl)) {
      const res = await fetch(videoUrl, { signal });
      if (res.url) videoUrl = res.url;
    }
    videoUrl = videoUrl.split('?')[0];
    const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`, { signal });
    if (!res.ok) return null;
    const o = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!o) return null;
    const imageUrl = typeof o.thumbnail_url === 'string' && /^https:\/\//.test(o.thumbnail_url) ? o.thumbnail_url : null;
    const credit = creditFromOembed(o, videoUrl);
    return imageUrl || credit ? { sourceUrl: videoUrl, imageUrl, credit } : null;
  } catch {
    return null;
  }
}

/** Is this a TikTok link (tiktok.com, vm.tiktok.com, …)? */
export const isTikTokLink = (text: string | null | undefined) => !!text && /(^|\/\/|\.)tiktok\.com\//i.test(text);

/** Fills a missing picture or creator in an import with what the phone got from TikTok. */
export function withPhoneDetails(result: ImportSuccess, phone: PhoneOembed | null): ImportSuccess {
  if (!phone) return result;
  return {
    ...result,
    recipe: { ...result.recipe, imageUrl: result.recipe.imageUrl ?? phone.imageUrl },
    source: { ...result.source, credit: result.source.credit?.handle ? result.source.credit : (phone.credit ?? result.source.credit) },
  };
}

/* ---------------- imported → app recipe ---------------- */

const UNIT_MAP: Record<string, { unit: string; factor: number }> = {
  kg: { unit: 'g', factor: 1000 },
  l: { unit: 'ml', factor: 1000 },
  dl: { unit: 'ml', factor: 100 },
  cl: { unit: 'ml', factor: 10 },
  cup: { unit: 'cups', factor: 1 },
  pinch: { unit: 'pinch', factor: 1 },
  clove: { unit: 'cloves', factor: 1 },
  can: { unit: 'cans', factor: 1 },
  slice: { unit: 'slices', factor: 1 },
};

export function toIngredient(i: ImportedIngredient, index: number): Ingredient {
  const m = UNIT_MAP[i.unit] ?? { unit: i.unit, factor: 1 };
  const name = i.name.charAt(0).toUpperCase() + i.name.slice(1);
  return {
    // Steps refer to the server's ids (i1, i2…); older servers send none.
    id: i.id ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'}-${index}`,
    name,
    // No amount: "to taste" (null, shown as "pinch") for pinches, else 0 (a plain item).
    quantity: i.amount ? Math.round(i.amount * m.factor * 100) / 100 : i.unit === 'pinch' ? null : 0,
    unit: i.amount ? m.unit : i.unit === 'pinch' ? 'pinch' : '',
    aisle: aisleFor(name),
    ...(i.note ? { note: i.note } : {}),
    ...(i.estimated ? { estimated: true } : {}),
  };
}

/** An ingredient as one editable line ("200 g flour"), for the edit form. */
export function ingredientLine(i: ImportedIngredient) {
  if (!i.amount) return i.name;
  const amount = Number.isInteger(i.amount) ? String(i.amount) : String(Math.round(i.amount * 100) / 100);
  // Same unit words the rest of the app uses ("cloves", "cups"), without converting amounts.
  const unit = i.unit === 'kg' || i.unit === 'l' || i.unit === 'dl' || i.unit === 'cl' ? i.unit : (UNIT_MAP[i.unit]?.unit ?? i.unit);
  return `${amount}${unit ? ` ${unit}` : ''} ${i.name}`;
}

/** Where an import came from, for the recipe's credit. */
export type ImportOrigin = { kind: SourceKind; host: string | null; credit?: SourceCredit | null };

const SOURCE_OF: Partial<Record<SourceKind, ImportSource>> = { tiktok: 'tiktok', youtube: 'youtube', website: 'web', instagram: 'web' };

/**
 * The credit an imported recipe always carries: the creator's @handle (videos) or the site's name,
 * the link back, and the sticker text ("From TikTok" / "From YouTube" / the site name).
 * Pasted text has no source and no credit.
 */
export function creditFields(origin: ImportOrigin | null | undefined, sourceUrl: string | null | undefined): Pick<Recipe, 'source' | 'creatorHandle' | 'creatorUrl' | 'imageCreditText'> {
  const source = origin ? SOURCE_OF[origin.kind] : undefined;
  if (!origin || !source) return {};
  const c = origin.credit;
  const host = (origin.host ?? (sourceUrl ? safeHost(sourceUrl) : null))?.replace(/^www\./, '') ?? null;
  const site = c?.siteName?.trim() || (origin.kind === 'instagram' ? 'Instagram' : host) || undefined;
  const platform = source === 'tiktok' ? 'TikTok' : source === 'youtube' ? 'YouTube' : null;
  // "From @pastaqueen on TikTok"; "From TikTok" when there's no handle; the site's name for websites.
  const sticker = platform ? (c?.handle?.trim() ? `From ${c.handle.trim()} on ${platform}` : `From ${platform}`) : site;
  const handle = source === 'web' ? (c?.handle?.trim() || site) : c?.handle?.trim() || undefined;
  return {
    source,
    ...(handle ? { creatorHandle: handle } : {}),
    ...(c?.profileUrl ? { creatorUrl: c.profileUrl } : {}),
    ...(sticker ? { imageCreditText: sticker } : {}),
  };
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export function toRecipe(r: ImportedRecipe, origin?: ImportOrigin | null): Omit<Recipe, 'id' | 'custom'> {
  return {
    ...creditFields(origin, r.sourceUrl),
    title: r.title.trim() || 'Imported recipe',
    image: r.imageUrl ? { uri: r.imageUrl } : null,
    description: r.description ?? '',
    category: r.category && (categories as readonly string[]).includes(r.category) ? r.category : 'Dinner',
    minutes: r.minutes ?? 30,
    servings: r.servings ?? 2,
    calories: r.nutrition?.calories ?? 0,
    nutrition: { protein: r.nutrition?.protein ?? 0, carbs: r.nutrition?.carbs ?? 0, fat: r.nutrition?.fat ?? 0 },
    ...nutritionExtras(r.nutrition),
    difficulty: 'Easy',
    tags: r.tags.filter((t) => (dietTags as readonly string[]).includes(t)),
    ingredients: r.ingredients.map(toIngredient),
    steps: r.steps,
    sourceUrl: r.sourceUrl ?? undefined,
    origin: 'import',
    ...(r.description ? { description: r.description } : {}),
    ...(r.mealType ? { mealType: r.mealType } : {}),
    ...(r.prepMinutes ? { prepMinutes: r.prepMinutes } : {}),
    ...(r.cookMinutes ? { cookMinutes: r.cookMinutes } : {}),
    ...(r.diet ? { diet: r.diet } : {}),
    ...(r.stepMeta?.length === r.steps.length ? { stepMeta: r.stepMeta.map((m) => ({ ingredientIds: m.ingredientIds, timerSeconds: m.timerSeconds, ...(m.estimated ? { estimated: true } : {}) })) } : {}),
    ...(r.estimated && (r.estimated.servings || r.estimated.time) ? { estimated: { servings: r.estimated.servings, time: r.estimated.time } } : {}),
  };
}

const MISSING_TEXT: Record<MissingField, string> = {
  title: 'the recipe’s name',
  ingredients: 'the ingredients',
  steps: 'the steps',
  amounts: 'some ingredient amounts',
  servings: 'how many it serves',
  minutes: 'how long it takes',
};

/** "We couldn't find the steps and how many it serves." */
export function missingMessage(missing: MissingField[]) {
  const parts = missing.map((m) => MISSING_TEXT[m]);
  if (!parts.length) return '';
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `We couldn’t find ${list} in the source. Please fill ${missing.length === 1 ? 'it' : 'them'} in.`;
}

export const sourceLabel: Record<SourceKind, string> = { website: 'website', tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', text: 'pasted text' };

/** What the edit form is pre-filled with when an import is partial or the user wants to edit first. */
export type RecipeDraft = {
  title: string;
  link: string;
  photoUrl: string | null;
  category: Category;
  minutes: number;
  servings: number;
  calories: string;
  protein: string;
  ingredientsText: string;
  stepsText: string;
  tags: DietTag[];
  /** Shown at the top of the form. */
  notice: string | null;
  fromImport: boolean;
  /** Full nutrition from the import, kept when the user doesn't change calories/protein. */
  importedNutrition: ImportedRecipe['nutrition'];
  /** Where it was imported from, so the saved recipe keeps its credit. */
  origin?: ImportOrigin | null;
};

export function draftFromImport(r: ImportedRecipe, notice: string | null, origin?: ImportOrigin | null): RecipeDraft {
  return {
    origin: origin ?? null,
    title: r.title,
    link: r.sourceUrl ?? '',
    photoUrl: r.imageUrl,
    category: r.category ?? 'Dinner',
    minutes: r.minutes ?? 30,
    servings: r.servings ?? 2,
    calories: r.nutrition ? String(r.nutrition.calories) : '',
    protein: r.nutrition ? String(r.nutrition.protein) : '',
    ingredientsText: r.ingredients.map(ingredientLine).join('\n'),
    stepsText: r.steps.join('\n'),
    tags: r.tags,
    notice,
    fromImport: true,
    importedNutrition: r.nutrition,
  };
}

/** A caption or page title as a recipe title: no hashtags, emojis or trailing punctuation. */
export function cleanTitle(raw: string) {
  return raw
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s:;,.!|-]+$/, '');
}

export function draftFromFailure(f: ImportFailure, input: string): RecipeDraft {
  const link = f.partial?.sourceUrl ?? (/^https?:\/\//i.test(input.trim()) ? input.trim() : '');
  return {
    origin: f.source && link ? { kind: f.source.kind, host: f.source.host, credit: f.partial?.credit ?? null } : null,
    // A caption isn't a title: no hashtags or emojis ("Best burger ever 😍🍔 #foodtok" → "Best burger ever").
    title: cleanTitle(f.partial?.title ?? '').slice(0, 120),
    link,
    photoUrl: f.partial?.imageUrl ?? null,
    category: 'Dinner',
    minutes: 30,
    servings: 2,
    calories: '',
    protein: '',
    ingredientsText: '',
    stepsText: link ? '' : input.trim().slice(0, 4000),
    tags: [],
    notice: `${f.message} Fill in what you know below.`,
    fromImport: true,
    importedNutrition: null,
  };
}

/** Where the captions, the dish, faces and hands are in a cover (a JPEG in base64). Null after 10 seconds (the import's loading screen is showing), or when the server can't say. */
export async function lookAtCover(jpegBase64: string): Promise<CoverLook | null> {
  if (!IMPORT_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(IMPORT_URL, { method: 'POST', signal: controller.signal, headers: { 'content-type': 'application/json', 'x-install-id': await getInstallId() }, body: JSON.stringify({ cover: jpegBase64 }) });
    const json = (await res.json()) as { ok?: boolean; look?: CoverLook };
    return json.ok && json.look ? json.look : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
