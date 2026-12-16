/**
 * Supabase Edge Function entry point (Deno).
 *
 * Secrets (set with `supabase secrets set`, never in the app):
 *   ANTHROPIC_API_KEY   required for AI extraction
 *   RATE_LIMIT_SALT     random string used to hash device ids and IPs
 *   IMPORT_DAILY_CAP    optional, default 500 AI imports per day for the whole app
 *   IMPORT_MODEL        optional, default claude-haiku-5-5 (claude-sonnet-5-5 for better steps)
 *   GEMINI_API_KEY      optional: reads a TikTok's video (speech + on-screen text) when its caption has no recipe
 *                       also finds the text and the dish in cover pictures (lib/cover.ts)
 *   VIDEO_MODEL         optional, default gemini-3.5-flash-lite
 * SUPABASE_URL and the server key (SUPABASE_SECRET_KEYS, or the legacy SUPABASE_SERVICE_ROLE_KEY)
 * are provided by Supabase automatically.
 */
import { SupabaseDiscover } from './lib/discover.ts';
import { claudeCaller, claudeNutritionCaller, claudeStepWriter } from './lib/extract.ts';
import { SupabaseShared } from './lib/shared.ts';
import { handle } from './lib/handler.ts';
import { SupabaseCache, SupabaseLimiter, pickServerKey } from './lib/limits.ts';
import { geminiVideoReader } from './lib/video.ts';
import { geminiCoverReader, withRetry } from './lib/cover.ts';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Response | Promise<Response>): void };

const env = (k: string) => Deno.env.get(k) ?? '';
const key = env('ANTHROPIC_API_KEY');
const supabaseUrl = env('SUPABASE_URL');
const serviceKey = pickServerKey(env('SUPABASE_SECRET_KEYS'), env('SUPABASE_SERVICE_ROLE_KEY'));
if (!serviceKey) console.error('No Supabase server key found: rate limits will fail closed and imports will be refused.');
const gemini = env('GEMINI_API_KEY');
if (!gemini) console.warn('GEMINI_API_KEY is not set: TikToks without a recipe in the caption can’t be read from the video.');
const salt = env('RATE_LIMIT_SALT');
if (!salt) console.warn('RATE_LIMIT_SALT is not set; set it so hashed ids cannot be guessed.');

const deps = {
  ai: key ? claudeCaller(key, env('IMPORT_MODEL') || undefined) : null,
  nutritionAi: key ? claudeNutritionCaller(key, env('IMPORT_MODEL') || undefined) : null,
  limiter: new SupabaseLimiter(supabaseUrl, serviceKey),
  cache: new SupabaseCache(supabaseUrl, serviceKey),
  shared: new SupabaseShared(supabaseUrl, serviceKey),
  discover: new SupabaseDiscover(supabaseUrl, serviceKey),
  // Admin mode (publishing to Discover): only with this secret, set by the owner. Never in the app.
  adminToken: env('DISCOVER_ADMIN_TOKEN'),
  // TikToks whose caption has no recipe: Gemini reads the video (speech + on-screen text).
  videoReader: gemini ? geminiVideoReader(gemini, env('VIDEO_MODEL') || undefined) : null,
  // Cover pictures: Gemini finds the text and the dish, the phone does the cropping.
  coverReader: gemini ? withRetry(geminiCoverReader(gemini, env('VIDEO_MODEL') || undefined)) : null,
  stepWriter: key ? claudeStepWriter(key, env('IMPORT_MODEL') || undefined) : null,
  salt: salt || 'unset-salt',
  dailyAiCap: Number(env('IMPORT_DAILY_CAP')) || undefined,
  log: (e: Record<string, unknown>) => console.log(JSON.stringify(e)),
};

Deno.serve((req) => handle(req, deps));
