/**
 * App-wide settings. Values come from EXPO_PUBLIC_* environment variables (see .env.example),
 * so nothing secret lives here: anything in the app can be read by anyone who downloads it.
 */

/**
 * The recipe import backend (the Supabase Edge Function in supabase/functions/import-recipe).
 * Empty = import isn't set up in this build, and the app says so.
 */
const SERVER = process.env.EXPO_PUBLIC_IMPORT_URL ?? '';
/** A test or screenshot run: a browser driven by a script, Node's test runner, or EXPO_PUBLIC_TEST_MODE=1. */
const TESTING = process.env.EXPO_PUBLIC_TEST_MODE === '1' || !!process.env.NODE_TEST_CONTEXT || (typeof navigator !== 'undefined' && !!(navigator as { webdriver?: boolean }).webdriver);
/** Tests never reach the real server (it counts every call): they get an address that doesn't exist, to fake. A server on this computer is fine. */
export const IMPORT_URL = SERVER && TESTING && !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(SERVER) ? 'https://test.invalid/import-recipe' : SERVER;

/**
 * Imported covers are looked at once (Gemini, on the server) so captions can be cropped out.
 * In the background, after the recipe is saved and showing (components/CoverCleaner).
 * On since 16 Dec 2026 (the owner's yes). False turns it off: imports then keep their ordinary photo.
 */
export const COVER_CHECK = true;

/**
 * Purchases: 'mock' (default, test mode, nothing is charged) or 'revenuecat' (real App Store
 * purchases through RevenueCat). Switch only after following SETUP.md.
 */
export const PURCHASES_MODE: 'mock' | 'revenuecat' = process.env.EXPO_PUBLIC_PURCHASES_MODE === 'revenuecat' ? 'revenuecat' : 'mock';

/** RevenueCat's public iOS SDK key (starts with "appl_"). Public by design, not a secret. */
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';

/** The RevenueCat entitlement that unlocks Pro. */
export const PRO_ENTITLEMENT = 'pro';
