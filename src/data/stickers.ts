import type { IconName } from '../components/Icon';

export type Sticker = { id: string; name: string; icon: IconName; color: 'sunshine' | 'tomato' | 'leaf' | 'sky' | 'berry' | 'lilac' };

/** A sticker's own colour. They're small treats, so they keep their bright colours. */
export const STICKER_COLORS: Record<Sticker['color'], string> = { sunshine: '#FFB020', tomato: '#FF5A1F', leaf: '#2F9E5C', sky: '#1E86F0', berry: '#FF5FB0', lilac: '#8B45F5' };

/** The collectible stickers for the Sticker book (the badges screen). Found at random after cooking (10%). */
export const stickers: Sticker[] = [
  { id: 'golden-pan', name: 'Golden Pan', icon: 'pot', color: 'sunshine' },
  { id: 'hot-stuff', name: 'Hot Stuff', icon: 'flameFill', color: 'tomato' },
  { id: 'green-thumb', name: 'Green Thumb', icon: 'fridge', color: 'leaf' },
  { id: 'cool-chef', name: 'Cool Chef', icon: 'snowflake', color: 'sky' },
  { id: 'sweetheart', name: 'Sweetheart', icon: 'heartFill', color: 'berry' },
  { id: 'night-owl', name: 'Night Owl', icon: 'moon', color: 'lilac' },
  { id: 'early-bird', name: 'Early Bird', icon: 'sun', color: 'sunshine' },
  { id: 'timer-pro', name: 'Timer Pro', icon: 'timer', color: 'tomato' },
  { id: 'bookworm', name: 'Bookworm', icon: 'book', color: 'leaf' },
  { id: 'shopper', name: 'Basket Boss', icon: 'cart', color: 'sky' },
  { id: 'trophy', name: 'Trophy Dish', icon: 'trophy', color: 'berry' },
  { id: 'crowned', name: 'Kitchen Royalty', icon: 'crown', color: 'lilac' },
];

/**
 * One sticker per new level (level 2 and up), next to the new title. Never found at random: only
 * by reaching the level.
 */
export const levelStickers: (Sticker & { level: number })[] = [
  { id: 'lv-fork', name: 'Trusty Fork', icon: 'fork', color: 'sky', level: 2 },
  { id: 'lv-bowl', name: 'Cozy Bowl', icon: 'bowl', color: 'leaf', level: 3 },
  { id: 'lv-bolt', name: 'Quick Hands', icon: 'bolt', color: 'sunshine', level: 4 },
  { id: 'lv-hat', name: 'Taller Hat', icon: 'star', color: 'lilac', level: 5 },
  { id: 'lv-bell', name: 'Order Up', icon: 'bell', color: 'tomato', level: 6 },
  { id: 'lv-notes', name: 'Secret Recipe', icon: 'notes', color: 'berry', level: 7 },
  { id: 'lv-flag', name: 'Kitchen Legend', icon: 'flag', color: 'sunshine', level: 8 },
];

/**
 * One sticker per streak milestone (3, 7, 14, 30, 50, 100 days), given on the Streak screen with
 * the bigger celebration. Never found at random.
 */
export const streakStickers: (Sticker & { days: number })[] = [
  { id: 'st-3', name: 'Three-Peat', icon: 'flameFill', color: 'sunshine', days: 3 },
  { id: 'st-7', name: 'Week Warrior', icon: 'calendar', color: 'tomato', days: 7 },
  { id: 'st-14', name: 'Fortnight Feast', icon: 'pot', color: 'leaf', days: 14 },
  { id: 'st-30', name: 'Month of Meals', icon: 'trophy', color: 'sky', days: 30 },
  { id: 'st-50', name: 'Half-Century Chef', icon: 'crown', color: 'berry', days: 50 },
  { id: 'st-100', name: 'Hundred Club', icon: 'star', color: 'lilac', days: 100 },
];
export const MILESTONES = streakStickers.map((s) => s.days);
/** The sticker for reaching exactly this streak (none between milestones). */
export const streakSticker = (days: number) => streakStickers.find((s) => s.days === days);

/** Every sticker in the book: the ones you find, then the level and streak ones. */
export const allStickers: Sticker[] = [...stickers, ...levelStickers, ...streakStickers];

/** The sticker that comes with a level (none for level 1). */
export const levelSticker = (level: number) => levelStickers.find((s) => s.level === level);
