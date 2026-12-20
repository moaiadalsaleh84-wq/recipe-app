import { addWeekToList, mergeIngredients, weekId } from '../lib/groceries';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { usePathname } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { BuddyId } from '../components/cats/types';
import { emptyProfile, type Profile } from '../data/onboarding';
import type { RecipeDraft } from '../lib/importApi';
import { entitlementActive, type Entitlement } from '../lib/purchases';
import {
  FAVORITES_ID,
  defaultGoals,
  recipes as builtInRecipes,
  type Aisle,
  type Category,
  type Cookbook,
  type CookedEntry,
  type Rating,
  type FilterTag,
  type Goals,
  type GroceryItem,
  type Ingredient,
  type Meal,
  type Recipe,
  type Units,
  type WeekPlan,
  type ImportedPicture,
} from '../data/mock';
import { swapPicture } from '../lib/coverSwap';
import { pantryPopRecipes } from '../data/pantryPop';
import { withoutDuplicates } from '../lib/pantryPopImport';
import { normalizeSourceUrl, removeDuplicateImports } from '../lib/sourceLink';

/** Everything that survives an app restart. */
type Saved = {
  buddy: BuddyId | null;
  favorites: string[];
  plan: WeekPlan;
  groceries: GroceryItem[];
  cookbooks: Cookbook[];
  customRecipes: Recipe[];
  notes: Record<string, string>;
  cooked: CookedEntry[];
  units: Units;
  goals: Goals;
  /** Finished the welcome quiz. */
  onboarded: boolean;
  /** Answers from onboarding. */
  profile: Profile;
  /** Active Pro subscription (or trial), if any. */
  pro: Entitlement | null;
  /** Fun stuff: counters behind XP, levels and badges. */
  /** bonusXp and stickers are newer, optional fields (older saves don't have them). */
  fun: { pets: number; listsDone: number; badges: string[]; lastLevel: number; bonusXp?: number; stickers?: string[]; /** Weekly challenges claimed (week keys, e.g. "2026-W48"). */ challenges?: string[]; /** Weekly recaps already shown (week keys). */ recapsSeen?: string[]; /** The "Tap to watch the original video" hint was shown once. */ seenImportHint?: boolean; /** The fox explained XP once (first Finished). */ seenXpHint?: boolean; /** The fox offered the dinner reminder (after your first dinner). */ askedReminder?: boolean; /** One-time fixes already run on saved imports (see ImportUpkeep). */ upkeep?: string[] };
  /** Successful imports so far (the free version includes FREE_LIMITS.imports). */
  importsUsed: number;
  /** Ingredients the user has at home, as typed. */
  pantry: string[];
  /** Planned meals already added to groceries this week (see addWeekToList), so adding the week twice adds nothing. */
  planAdded: string[];
  /** Leftovers nights ("Log leftovers"): they count for the streak like a cooked dinner. */
  leftovers: { date: string; recipeId?: string }[];
  /** Days you used a streak freeze yourself ("Night out? Use a freeze"). */
  freezes: string[];
  /** Your own photo of a dish, shown as that recipe's cover (recipe id → photo). Taken after cooking; the recipe keeps its own picture. */
  covers: Record<string, string>;
};

const STORAGE_KEY = 'recipe-app-state-v1';

export { groceryName } from '../lib/groceries';

const initialSaved: Saved = {
  buddy: null,
  // A new user starts empty: no pretend favorites, plans or shopping lists.
  favorites: [],
  plan: {},
  groceries: [],
  cookbooks: [],
  customRecipes: [],
  notes: {},
  cooked: [],
  units: 'metric',
  goals: defaultGoals,
  onboarded: false,
  profile: emptyProfile,
  pro: null,
  fun: { pets: 0, listsDone: 0, badges: [], lastLevel: 1, bonusXp: 0, stickers: [] },
  importsUsed: 0,
  pantry: [],
  planAdded: [],
  leftovers: [],
  freezes: [],
  covers: {},
};

/** What the free version includes. `customRecipes` counts recipes written by hand, not imports. */
export const FREE_LIMITS = { customRecipes: 5, cookbooks: 3, imports: 10, pantry: 10 };

/**
 * App state, saved on the device. Screens only use the functions exposed here,
 * so swapping AsyncStorage for a backend later won't touch the UI.
 */
type Store = Saved & {
  hydrated: boolean;
  setBuddy: (b: BuddyId) => void;
  setProfile: (p: Partial<Profile>) => void;
  completeOnboarding: () => void;
  /** Dev page only: show onboarding again, with its answers cleared. Recipes and history stay. */
  restartOnboarding: () => void;
  setPro: (e: Entitlement | null) => void;
  /** Fun counters */
  addPet: () => void;
  /** The after-cook surprise: extra XP (Lucky pan) or a sticker for the Sticker book. */
  claimBonus: (b: { xp?: number; sticker?: string }) => void;
  addListDone: () => void;
  addStickers: (ids: string[]) => void;
  unlockBadges: (ids: string[]) => void;
  setLastLevel: (n: number) => void;
  markImportHintSeen: () => void;
  markXpHintSeen: () => void;
  /** The fox offered the dinner reminder (yes or no, he won't ask again). */
  markReminderAsked: () => void;
  /** Remembers that a one-time fix for saved imports has run. */
  markUpkeepDone: (job: string) => void;
  isPro: boolean;

  // Import
  countImport: () => void;
  /** Pre-fill for the recipe form (not saved across restarts). */
  draft: RecipeDraft | null;
  setDraft: (d: RecipeDraft | null) => void;

  // Pantry
  addPantry: (name: string) => boolean;
  removePantry: (name: string) => void;
  restorePantry: (items: string[]) => void;

  // Recipes
  allRecipes: Recipe[];
  getRecipe: (id: string | undefined) => Recipe | undefined;
  addRecipe: (r: Omit<Recipe, 'id' | 'custom'>) => string;
  updateRecipe: (id: string, patch: Partial<Omit<Recipe, 'id' | 'custom'>>) => void;
  /** Your recipe saved from this link already (any form of the same link), if any. */
  findBySource: (url: string | null | undefined) => Recipe | undefined;
  /** Shopping-list items not ticked yet: THE number for the List tab badge and "X left to buy". */
  leftToBuy: number;
  /** A Discover recipe you opened (memory only, until you save it). */
  rememberDiscover: (r: Recipe) => void;
  /** Hand-written recipes, the ones the free limit counts. */
  manualRecipeCount: number;
  deleteRecipe: (id: string) => void;
  /** A recipe saved from Discover, heart off: out of your recipes, but never deleted. */
  unsaveRecipe: (id: string) => void;
  /** The heart on again: brings back the copy you took out (its id), or null if there is none. */
  restoreRecipe: (url: string | null | undefined) => string | null;
  /** Your own recipes only. */
  setRecipeImage: (id: string, image: Recipe['image']) => void;
  /** An imported picture's cleaner version (or the same one, marked as looked at). A photo you chose stays. */
  swapImportedPicture: (id: string, from: ImportedPicture, to: ImportedPicture) => void;
  /** Your photo of the dish as the cover, or null for the recipe's own picture again. */
  setCover: (recipeId: string, photo: string | null) => void;
  setNote: (id: string, text: string) => void;
  setUnits: (u: Units) => void;
  setGoals: (g: Goals) => void;
  /** Logs a cooked meal and returns its id (its date), for the rating and photo. */
  logCooked: (recipeId: string, servings: number) => string;
  /** "How'd it taste?" on the Finish screen. */
  rateCooked: (date: string, rating: Rating) => void;
  /** "Log leftovers": today counts for the streak. */
  logLeftovers: (recipeId?: string) => void;
  /** "Use a freeze": today keeps the streak without cooking. */
  /** Use the week's freeze: today ("night out"), or a past day you missed (repairing the streak). */
  spendFreeze: (date?: string) => void;
  /** "Claim reward" on a finished weekly challenge (+100 XP, once per week). */
  claimChallenge: (weekKey: string) => void;
  /** The weekly recap for this week was shown. */
  markRecapSeen: (weekKey: string) => void;
  /** "Snap your plate": a photo of what you cooked. */
  setCookedPhoto: (date: string, photo: string) => void;

  // Filters (shared so recipe tags can apply a filter on the Recipes tab)
  category: Category | null;
  tags: FilterTag[];
  setCategory: (c: Category | null) => void;
  toggleTag: (t: FilterTag) => void;
  showOnlyTag: (t: FilterTag) => void;
  clearFilters: () => void;

  // Favorites and cookbooks
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => boolean; // returns new state
  addCookbook: (name: string) => string;
  renameCookbook: (id: string, name: string) => void;
  deleteCookbook: (id: string) => Cookbook | undefined;
  toggleInCookbook: (cookbookId: string, recipeId: string) => boolean; // returns new membership

  // Plan
  setMeal: (day: number, meal: Meal, recipeId: string | null) => void;

  // Groceries
  toggleGrocery: (key: string) => void;
  addIngredients: (recipeId: string, ingredients: Ingredient[], scale?: number) => number;
  /** Adds every planned meal of this week that isn't on the list yet. Returns what was new. */
  /** Adds this week's planned meals to the list; `pick` keeps only the ingredients you ticked. */
  addWeekToGroceries: (pick?: (recipeId: string, ingredient: Ingredient) => boolean) => { meals: number; items: number };
  addCustomItem: (name: string) => void;
  removeGrocery: (key: string) => void;
  clearCompleted: () => number;
};

/** How components read the store: each one re-renders only when something it uses changes (see useStore). */
type StoreHandle = { get: () => Store; subscribe: (listener: () => void) => () => void };
const StoreHandleContext = createContext<StoreHandle | null>(null);

export { formatQty, nameFor, roundQty } from '../lib/qty';

const without = (covers: Record<string, string>, id: string) => (covers[id] ? Object.fromEntries(Object.entries(covers).filter(([k]) => k !== id)) : covers);

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(initialSaved);
  const [hydrated, setHydrated] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [tags, setTags] = useState<FilterTag[]>([]);
  const [draft, setDraft] = useState<RecipeDraft | null>(null);

  /* ---------- persistence ---------- */
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Saved>;
          const loaded: Saved = { ...initialSaved, ...parsed, fun: { ...initialSaved.fun, ...parsed.fun }, profile: { ...initialSaved.profile, ...parsed.profile } };
          // One time only: the shopping list and meal plan start empty. Older versions could fill
          // them for you ("Plan my dinners", "Shop the week" adding everything); now you add what you want.
          const CLEAN_START = 'clean-list-plan-v1';
          const upkeep = loaded.fun.upkeep ?? [];
          const fresh = upkeep.includes(CLEAN_START) ? loaded : { ...loaded, groceries: [], plan: {}, planAdded: [], fun: { ...loaded.fun, upkeep: [...upkeep, CLEAN_START] } };
          // The same link imported twice (before imports checked for it): keep the newest copy.
          setSaved(removeDuplicateImports(fresh).saved);
        }
      })
      .catch(() => {
        // Corrupt or unavailable storage: start fresh rather than crash.
      })
      .finally(() => setHydrated(true));
  }, []);

  // Saves a moment after each change (so a burst of taps is one write), and right away when the
  // app goes to the background or the page closes, so the last change is never lost. Turning it all
  // into text happens then too, never between a tap and the screen changing.
  const pending = useRef<Saved | null>(null);
  const flush = useCallback(() => {
    if (pending.current === null) return;
    const text = JSON.stringify(pending.current);
    pending.current = null;
    AsyncStorage.setItem(STORAGE_KEY, text).catch(() => {});
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    pending.current = saved;
    const id = setTimeout(flush, 500);
    return () => clearTimeout(id);
  }, [saved, hydrated, flush]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    if (web) window.addEventListener('pagehide', flush);
    return () => {
      sub.remove();
      if (web) window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  const update = useCallback((fn: (s: Saved) => Partial<Saved>) => setSaved((s) => ({ ...s, ...fn(s) })), []);

  const setGroceries = useCallback((fn: (prev: GroceryItem[]) => GroceryItem[]) => setSaved((s) => ({ ...s, groceries: fn(s.groceries) })), []);

  /* ---------- recipes ---------- */
  // Built-in recipes, then the checked recipes from data/pantry-pop-recipes.json. An imported recipe
  // whose title is already used is skipped: the existing one wins.
  // Taken out of your recipes with the heart: hidden everywhere, but your notes, plan and history keep it.
  const customRecipes = useMemo(() => (saved.customRecipes.some((r) => r.unsaved) ? saved.customRecipes.filter((r) => !r.unsaved) : saved.customRecipes), [saved.customRecipes]);
  const allRecipes = useMemo(() => {
    const existing = [...customRecipes, ...builtInRecipes];
    const all = [...existing, ...withoutDuplicates(pantryPopRecipes, existing).kept];
    // A dish you photographed after cooking wears your photo; its own picture is kept for switching back.
    return all.map((r) => (saved.covers[r.id] ? { ...r, image: { uri: saved.covers[r.id] }, photoCrop: undefined, coverReplaced: { image: r.image } } : r));
  }, [customRecipes, saved.covers]);
  // Discover recipes opened but not saved: kept in memory only (never saved to the phone), so the
  // recipe page and Cook Mode can show them like any other recipe.
  const byId = useMemo(() => {
    const m = new Map<string, Recipe>();
    for (const r of allRecipes) if (!m.has(r.id)) m.set(r.id, r);
    return m;
  }, [allRecipes]);
  const [discovered, setDiscovered] = useState<Record<string, Recipe>>({});
  const rememberDiscover = useCallback((r: Recipe) => setDiscovered((d) => (d[r.id] === r ? d : { ...d, [r.id]: r })), []);
  const getRecipe = useCallback((id: string | undefined) => {
    if (!id) return undefined;
    const r = byId.get(id) ?? saved.customRecipes.find((x) => x.id === id);
    return r ?? discovered[id];
  }, [byId, saved.customRecipes, discovered]);

  const unsavedCopies = useRef<Recipe[]>([]);
  useEffect(() => {
    unsavedCopies.current = saved.customRecipes.filter((r) => r.unsaved);
  }, [saved.customRecipes]);
  /** The heart off: out of your recipes, favorites and cookbooks. Nothing is deleted: the heart brings it back. */
  const unsaveRecipe = useCallback(
    (id: string) =>
      update((s) => ({
        customRecipes: s.customRecipes.map((r) => (r.id === id ? { ...r, unsaved: true } : r)),
        favorites: s.favorites.filter((x) => x !== id),
        cookbooks: s.cookbooks.map((c) => (c.recipeIds.includes(id) ? { ...c, recipeIds: c.recipeIds.filter((x) => x !== id) } : c)),
      })),
    [update],
  );
  /** Saving it again: the copy you took out comes back just as it was (your edits, notes and plan too). */
  const restoreRecipe = useCallback(
    (url: string | null | undefined) => {
      const key = normalizeSourceUrl(url);
      const before = key ? unsavedCopies.current.find((r) => normalizeSourceUrl(r.sourceUrl) === key) : undefined;
      if (!before) return null;
      update((s) => ({ customRecipes: s.customRecipes.map((r) => (r.id === before.id ? { ...r, unsaved: undefined } : r)) }));
      return before.id;
    },
    [update],
  );
  const addRecipe = useCallback(
    (r: Omit<Recipe, 'id' | 'custom'>) => {
      // The same link as a recipe you took out before: that one comes back, with its notes and plan.
      const key = normalizeSourceUrl(r.sourceUrl);
      const before = key ? unsavedCopies.current.find((x) => normalizeSourceUrl(x.sourceUrl) === key) : undefined;
      const id = before?.id ?? uid('my');
      update((s) => ({ customRecipes: [{ ...r, origin: r.origin ?? 'manual', id, custom: true, addedAt: new Date().toISOString() }, ...s.customRecipes.filter((x) => x.id !== id)] }));
      return id;
    },
    [update],
  );
  /** Your recipe imported from this link already (any form of the same link), if any. */
  const findBySource = useCallback(
    (url: string | null | undefined) => {
      const key = normalizeSourceUrl(url);
      return key ? customRecipes.find((r) => normalizeSourceUrl(r.sourceUrl) === key) : undefined;
    },
    [customRecipes],
  );
  const leftToBuy = useMemo(() => saved.groceries.filter((g) => !g.checked).length, [saved.groceries]);
  const manualRecipeCount = useMemo(() => customRecipes.filter((r) => r.origin !== 'import').length, [customRecipes]);
  const countImport = useCallback(() => update((s) => ({ importsUsed: s.importsUsed + 1 })), [update]);

  /* ---------- pantry ---------- */
  const addPantry = useCallback(
    (name: string) => {
      const clean = name.trim().replace(/\s+/g, ' ');
      if (!clean || saved.pantry.some((p) => p.toLowerCase() === clean.toLowerCase())) return false;
      update((s) => ({ pantry: [clean.charAt(0).toUpperCase() + clean.slice(1), ...s.pantry] }));
      return true;
    },
    [saved.pantry, update],
  );
  const removePantry = useCallback((name: string) => update((s) => ({ pantry: s.pantry.filter((p) => p !== name) })), [update]);
  const restorePantry = useCallback((items: string[]) => update(() => ({ pantry: items })), [update]);

  const deleteRecipe = useCallback(
    (id: string) =>
      update((s) => {
        const plan: WeekPlan = {};
        for (const [day, p] of Object.entries(s.plan)) {
          plan[Number(day)] = Object.fromEntries(Object.entries(p).filter(([, rid]) => rid !== id));
        }
        return {
          customRecipes: s.customRecipes.filter((r) => r.id !== id),
          covers: without(s.covers, id),
          favorites: s.favorites.filter((x) => x !== id),
          cookbooks: s.cookbooks.map((c) => ({ ...c, recipeIds: c.recipeIds.filter((x) => x !== id) })),
          plan,
        };
      }),
    [update],
  );

  /** Saves edits to one of your own recipes (imported or written). */
  const updateRecipe = useCallback(
    (id: string, patch: Partial<Omit<Recipe, 'id' | 'custom'>>) =>
      // A new picture picked in the edit form replaces your photo of the dish too.
      update((s) => ({ customRecipes: s.customRecipes.map((r) => (r.id === id ? { ...r, ...patch } : r)), ...(patch.image && !patch.importedImage ? { covers: without(s.covers, id) } : {}) })),
    [update],
  );
  const setRecipeImage = useCallback(
    (id: string, image: Recipe['image']) => update((s) => ({ customRecipes: s.customRecipes.map((r) => (r.id === id ? { ...r, image } : r)), covers: without(s.covers, id) })),
    [update],
  );
  const swapImportedPicture = useCallback(
    (id: string, from: ImportedPicture, to: ImportedPicture) => update((s) => ({ customRecipes: s.customRecipes.map((r) => (r.id === id ? swapPicture(r, from, to) : r)) })),
    [update],
  );
  const setCover = useCallback(
    (recipeId: string, photo: string | null) => update((s) => ({ covers: photo ? { ...s.covers, [recipeId]: photo } : without(s.covers, recipeId) })),
    [update],
  );

  const setNote = useCallback((id: string, text: string) => update((s) => ({ notes: { ...s.notes, [id]: text } })), [update]);
  const setUnits = useCallback((units: Units) => update(() => ({ units })), [update]);
  const setGoals = useCallback((goals: Goals) => update(() => ({ goals })), [update]);
  const setBuddy = useCallback((buddy: BuddyId) => update(() => ({ buddy })), [update]);
  const setProfile = useCallback((p: Partial<Profile>) => update((s) => ({ profile: { ...s.profile, ...p } })), [update]);
  const completeOnboarding = useCallback(() => update(() => ({ onboarded: true })), [update]);
  const restartOnboarding = useCallback(
    () => update((s) => ({ onboarded: false, profile: { ...s.profile, ...emptyProfile, sources: undefined, savedCount: undefined, cookedShare: undefined, blockers: undefined, maxMinutes: undefined, weekendsLonger: undefined, nightsPerWeek: undefined, dealSignedAt: undefined, firstWeek: undefined } })),
    [update],
  );
  const setPro = useCallback((pro: Entitlement | null) => update(() => ({ pro })), [update]);
  const addPet = useCallback(() => update((s) => ({ fun: { ...s.fun, pets: s.fun.pets + 1 } })), [update]);
  const claimBonus = useCallback(
    (b: { xp?: number; sticker?: string }) =>
      update((s) => {
        const have = s.fun.stickers ?? [];
        return { fun: { ...s.fun, bonusXp: (s.fun.bonusXp ?? 0) + (b.xp ?? 0), stickers: b.sticker && !have.includes(b.sticker) ? [...have, b.sticker] : have } };
      }),
    [update],
  );
  /** Adds stickers to the book (the ones that come with a level). */
  const addStickers = useCallback(
    (ids: string[]) =>
      update((s) => {
        const have = s.fun.stickers ?? [];
        const add = ids.filter((id) => !have.includes(id));
        return add.length ? { fun: { ...s.fun, stickers: [...have, ...add] } } : {};
      }),
    [update],
  );
  const addListDone = useCallback(() => update((s) => ({ fun: { ...s.fun, listsDone: s.fun.listsDone + 1 } })), [update]);
  const unlockBadges = useCallback(
    (ids: string[]) => update((s) => ({ fun: { ...s.fun, badges: [...s.fun.badges, ...ids.filter((id) => !s.fun.badges.includes(id))] } })),
    [update],
  );
  const setLastLevel = useCallback((n: number) => update((s) => ({ fun: { ...s.fun, lastLevel: n } })), [update]);
  const markXpHintSeen = useCallback(() => update((s) => (s.fun.seenXpHint ? {} : { fun: { ...s.fun, seenXpHint: true } })), [update]);
  const markReminderAsked = useCallback(() => update((s) => (s.fun.askedReminder ? {} : { fun: { ...s.fun, askedReminder: true } })), [update]);
  const markImportHintSeen = useCallback(() => update((s) => (s.fun.seenImportHint ? {} : { fun: { ...s.fun, seenImportHint: true } })), [update]);
  const markUpkeepDone = useCallback(
    (job: string) => update((s) => (s.fun.upkeep?.includes(job) ? {} : { fun: { ...s.fun, upkeep: [...(s.fun.upkeep ?? []), job] } })),
    [update],
  );
  const logCooked = useCallback(
    (recipeId: string, servings: number) => {
      const date = new Date().toISOString();
      update((s) => ({ cooked: [{ recipeId, servings, date }, ...s.cooked] }));
      return date;
    },
    [update],
  );
  const logLeftovers = useCallback((recipeId?: string) => update((s) => ({ leftovers: [{ date: new Date().toISOString(), recipeId }, ...s.leftovers] })), [update]);
  const spendFreeze = useCallback((date?: string) => update((s) => ({ freezes: [date ?? new Date().toISOString(), ...s.freezes] })), [update]);
  const claimChallenge = useCallback(
    (weekKey: string) => update((s) => (s.fun.challenges?.includes(weekKey) ? {} : { fun: { ...s.fun, challenges: [...(s.fun.challenges ?? []), weekKey] } })),
    [update],
  );
  const markRecapSeen = useCallback(
    (weekKey: string) => update((s) => (s.fun.recapsSeen?.includes(weekKey) ? {} : { fun: { ...s.fun, recapsSeen: [...(s.fun.recapsSeen ?? []), weekKey] } })),
    [update],
  );
  const rateCooked = useCallback(
    (date: string, rating: Rating) => update((s) => ({ cooked: s.cooked.map((c) => (c.date === date ? { ...c, rating } : c)) })),
    [update],
  );
  const setCookedPhoto = useCallback(
    (date: string, photo: string) =>
      update((s) => {
        // Your photo of the dish becomes the recipe's cover (⋯ on the recipe switches back).
        const id = s.cooked.find((c) => c.date === date)?.recipeId;
        return { cooked: s.cooked.map((c) => (c.date === date ? { ...c, photo } : c)), ...(id ? { covers: { ...s.covers, [id]: photo } } : {}) };
      }),
    [update],
  );

  /* ---------- filters ---------- */
  const toggleTag = useCallback((t: FilterTag) => setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])), []);
  const showOnlyTag = useCallback((t: FilterTag) => {
    setCategory(null);
    setTags([t]);
  }, []);
  const clearFilters = useCallback(() => {
    setCategory(null);
    setTags([]);
  }, []);

  /* ---------- favorites & cookbooks ---------- */
  const isFavorite = useCallback((id: string) => saved.favorites.includes(id), [saved.favorites]);
  const toggleFavorite = useCallback(
    (id: string) => {
      const next = !saved.favorites.includes(id);
      update((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [id, ...s.favorites] }));
      return next;
    },
    [saved.favorites, update],
  );

  const addCookbook = useCallback(
    (name: string) => {
      const id = uid('cb');
      update((s) => ({ cookbooks: [...s.cookbooks, { id, name: name.trim() || 'New cookbook', recipeIds: [] }] }));
      return id;
    },
    [update],
  );
  const renameCookbook = useCallback(
    (id: string, name: string) => update((s) => ({ cookbooks: s.cookbooks.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c)) })),
    [update],
  );
  const deleteCookbook = useCallback(
    (id: string) => {
      const cb = saved.cookbooks.find((c) => c.id === id);
      update((s) => ({ cookbooks: s.cookbooks.filter((c) => c.id !== id) }));
      return cb;
    },
    [saved.cookbooks, update],
  );
  const toggleInCookbook = useCallback(
    (cookbookId: string, recipeId: string) => {
      if (cookbookId === FAVORITES_ID) return toggleFavorite(recipeId);
      const cb = saved.cookbooks.find((c) => c.id === cookbookId);
      const next = !cb?.recipeIds.includes(recipeId);
      update((s) => ({
        cookbooks: s.cookbooks.map((c) =>
          c.id !== cookbookId ? c : { ...c, recipeIds: c.recipeIds.includes(recipeId) ? c.recipeIds.filter((x) => x !== recipeId) : [recipeId, ...c.recipeIds] },
        ),
      }));
      return next;
    },
    [saved.cookbooks, toggleFavorite, update],
  );

  /* ---------- plan ---------- */
  const setMeal = useCallback(
    (day: number, meal: Meal, recipeId: string | null) =>
      update((s) => {
        const dayPlan = { ...s.plan[day] };
        if (recipeId) dayPlan[meal] = recipeId;
        else delete dayPlan[meal];
        return { plan: { ...s.plan, [day]: dayPlan } };
      }),
    [update],
  );

  /* ---------- groceries ---------- */
  // Ticking an item means you bought it: it's now at home too, so every "2 of 5 at home" agrees.
  // (Unticking leaves the pantry alone: you may well still have it.)
  const toggleGrocery = useCallback(
    (key: string) =>
      setSaved((s) => {
        const item = s.groceries.find((i) => i.key === key);
        const groceries = s.groceries.map((i) => (i.key === key ? { ...i, checked: !i.checked } : i));
        const name = item && !item.checked ? item.name.trim() : '';
        const pantry = name && !s.pantry.some((p) => p.toLowerCase() === name.toLowerCase()) ? [name, ...s.pantry] : s.pantry;
        return { ...s, groceries, pantry };
      }),
    [],
  );

  const addIngredients = useCallback(
    (recipeId: string, ingredients: Ingredient[], scale = 1) => {
      setGroceries((prev) => mergeIngredients(prev, recipeId, ingredients, scale));
      return ingredients.length;
    },
    [setGroceries],
  );

  /** "Add this week to groceries": safe to repeat. Each planned meal is added once per week. */
  const addWeekToGroceries = useCallback((pick?: (recipeId: string, ingredient: Ingredient) => boolean) => {
    let result = { meals: 0, items: 0 };
    setSaved((s) => {
      const all = [...s.customRecipes, ...builtInRecipes, ...pantryPopRecipes];
      const out = addWeekToList(s.groceries, s.plan, s.planAdded ?? [], (id) => all.find((r) => r.id === id)?.ingredients, weekId(), pick as ((recipeId: string, ing: unknown) => boolean) | undefined);
      result = { meals: out.meals, items: out.items };
      if (out.meals === 0) return s;
      return { ...s, groceries: out.list, planAdded: out.added };
    });
    return result;
  }, []);

  const addCustomItem = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const aisle: Aisle = 'Other';
      setGroceries((prev) => [{ key: `${uid('item')}|`, name: clean, quantity: 1, unit: '', aisle, recipeIds: [], checked: false }, ...prev]);
    },
    [setGroceries],
  );

  const removeGrocery = useCallback((key: string) => setGroceries((prev) => prev.filter((i) => i.key !== key)), [setGroceries]);

  const clearCompleted = useCallback(() => {
    const count = saved.groceries.filter((i) => i.checked).length;
    setGroceries((prev) => prev.filter((i) => !i.checked));
    return count;
  }, [saved.groceries, setGroceries]);

  const value = useMemo<Store>(
    () => ({
      ...saved,
      customRecipes,
      hydrated,
      setBuddy,
      setProfile,
      completeOnboarding,
      restartOnboarding,
      setPro,
      addPet,
      claimBonus,
      addListDone,
      addStickers,
      unlockBadges,
      setLastLevel,
      markImportHintSeen,
      markXpHintSeen,
      markReminderAsked,
      markUpkeepDone,
      isPro: entitlementActive(saved.pro),
      countImport,
      draft,
      setDraft,
      addPantry,
      removePantry,
      restorePantry,
      allRecipes,
      getRecipe,
      addRecipe,
      updateRecipe,
      findBySource,
      leftToBuy,
      rememberDiscover,
      manualRecipeCount,
      deleteRecipe,
      unsaveRecipe,
      restoreRecipe,
      setRecipeImage,
      swapImportedPicture,
      setCover,
      setNote,
      setUnits,
      setGoals,
      logCooked,
      rateCooked,
      logLeftovers,
      spendFreeze,
      claimChallenge,
      markRecapSeen,
      setCookedPhoto,
      category,
      tags,
      setCategory,
      toggleTag,
      showOnlyTag,
      clearFilters,
      isFavorite,
      toggleFavorite,
      addCookbook,
      renameCookbook,
      deleteCookbook,
      toggleInCookbook,
      setMeal,
      toggleGrocery,
      addIngredients,
      addWeekToGroceries,
      addCustomItem,
      removeGrocery,
      clearCompleted,
    }),
    [
      saved, customRecipes, hydrated, setBuddy, setProfile, completeOnboarding, restartOnboarding, setPro, addPet, claimBonus, addListDone, addStickers, unlockBadges, setLastLevel, markImportHintSeen, markXpHintSeen, markReminderAsked, markUpkeepDone, countImport, draft, addPantry, removePantry, restorePantry, allRecipes, getRecipe, addRecipe, updateRecipe, findBySource, leftToBuy, rememberDiscover, manualRecipeCount, deleteRecipe, unsaveRecipe, restoreRecipe, setRecipeImage, swapImportedPicture, setCover, setNote, setUnits, setGoals, logCooked, rateCooked, logLeftovers, spendFreeze, claimChallenge, markRecapSeen, setCookedPhoto,
      category, tags, toggleTag, showOnlyTag, clearFilters, isFavorite, toggleFavorite, addCookbook, renameCookbook,
      deleteCookbook, toggleInCookbook, setMeal, toggleGrocery, addIngredients, addWeekToGroceries, addCustomItem,
      removeGrocery, clearCompleted,
    ],
  );

  // Keep the latest store for selector subscribers, and tell them after each change. The ref is
  // updated during render on purpose: children rendered in this same pass (useStoreSelector,
  // useStats) must read the new data, not the previous one. Before, a screen mixing useStore and
  // useStats could see two different streaks for one frame (it showed a wrong "New badge!" popup).
  const latest = useRef(value);
  const listeners = useRef(new Set<() => void>());
  // eslint-disable-next-line react-hooks/refs
  latest.current = value;
  useLayoutEffect(() => {
    listeners.current.forEach((l) => l());
  }, [value]);
  const handle = useMemo<StoreHandle>(
    () => ({
      get: () => latest.current,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
    }),
    [],
  );

  return (
    <StoreHandleContext.Provider value={handle}>
      <LateScreens />
      {children}
    </StoreHandleContext.Provider>
  );
}

function useStoreHandle() {
  const handle = useContext(StoreHandleContext);
  if (!handle) throw new Error('useStoreSelector must be used inside <StoreProvider>');
  return handle;
}

/**
 * One small piece of the store; the component re-renders only when that piece changes. Return a
 * plain value (a boolean, a number, a string) or something the store keeps stable.
 *   const fav = useStoreSelector((s) => s.favorites.includes(id));
 */
export function useStoreSelector<T>(select: (s: Store) => T): T {
  const handle = useStoreHandle();
  return useSyncExternalStore(useSubscribe(handle), () => select(handle.get()), () => select(handle.get()));
}

/** Reads the store at the moment you call it (for press handlers), without re-rendering on changes. */
export function useStoreGetter() {
  return useStoreHandle().get;
}

/*
 * Screens you can't see right now (the other tabs, a page under this one) wait until the one you're
 * tapping has changed and you've stopped tapping; then they all catch up in one go. Going to another
 * screen brings them up to date first.
 */
const LATE_MS = 250;
const late = new Set<() => void>();
let lateTimer: ReturnType<typeof setTimeout> | undefined;
function catchUp() {
  clearTimeout(lateTimer);
  const all = [...late];
  late.clear();
  all.forEach((l) => l());
}
function changeLate(l: () => void) {
  late.add(l);
  clearTimeout(lateTimer);
  lateTimer = setTimeout(catchUp, LATE_MS);
}
/** Brings waiting screens up to date as soon as you go somewhere. Draws nothing. */
function LateScreens() {
  const path = usePathname();
  useLayoutEffect(catchUp, [path]);
  return null;
}

/** Changes to the store, right away on the screen you're on and a moment later everywhere else. */
function useSubscribe(handle: StoreHandle) {
  const nav = useContext(NavigationContext);
  return useCallback(
    (listener: () => void) => {
      const off = handle.subscribe(() => (nav && !nav.isFocused() ? changeLate(listener) : listener()));
      return () => {
        off();
        late.delete(listener);
      };
    },
    [handle, nav],
  );
}

/**
 * The store. The component re-renders only when something it reads here changes: liking a recipe
 * doesn't redraw the shopping list, ticking an item doesn't redraw Discover.
 *   const { plan, setMeal } = useStore();
 */
export function useStore(): Store {
  const handle = useStoreHandle();
  const [view] = useState(() => {
    const used = new Set<keyof Store>();
    let seen = handle.get();
    return {
      // The store as it was when something this component reads last changed.
      snapshot: () => {
        const now = handle.get();
        if (now !== seen) for (const k of used) if (!Object.is(seen[k], now[k])) return (seen = now);
        return seen;
      },
      // Always the newest values, and it notes what was read.
      read: new Proxy({} as Store, {
        get: (_, k) => {
          used.add(k as keyof Store);
          return handle.get()[k as keyof Store];
        },
      }),
    };
  });
  const subscribe = useSubscribe(handle);
  useSyncExternalStore(subscribe, view.snapshot, view.snapshot);
  return view.read;
}


/** Nutrition totals for a list of recipe ids (one serving each). */
export function totalsFor(ids: (string | undefined)[], getRecipe: (id: string | undefined) => Recipe | undefined) {
  return ids.reduce(
    (acc, id) => {
      const r = getRecipe(id);
      if (!r) return acc;
      return {
        calories: acc.calories + r.calories,
        protein: acc.protein + r.nutrition.protein,
        carbs: acc.carbs + r.nutrition.carbs,
        fat: acc.fat + r.nutrition.fat,
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
