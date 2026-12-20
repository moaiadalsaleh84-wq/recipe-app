import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const enabled = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * The haptics map (one meaning each, used everywhere):
 * - tap      light impact: normal taps on buttons, cards, rows, icons
 * - select   selection: chips, tabs, steppers, segmented controls, pickers
 * - medium   medium impact: ticking an ingredient or a grocery, finishing a cooking step
 * - success  notification success: finishing a dinner, a badge, the streak, the challenge, saving
 * - warning  notification warning: delete, a timer ringing
 * - stamp    the hardest hit we can make (stacked Heavy and Rigid impacts, then the Error buzz): a stamp hitting the page, and nothing else
 *
 * Never two at once: within 120 ms only the stronger one plays (a button's own light tap gives way
 * to the success its action fires).
 */
const RANK = { select: 0, tap: 1, medium: 2, success: 3, warning: 3, stamp: 3 } as const;
export type HapticKind = keyof typeof RANK | 'heavy';

const WINDOW = 120;
let last = { at: -Infinity, rank: -1 };
let pending: ReturnType<typeof setTimeout> | null = null;
let pendingRank = -1;

const engines: Record<keyof typeof RANK, () => Promise<void>> = {
  select: () => Haptics.selectionAsync(),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  stamp: () => {
    slam();
    return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },
};

/**
 * The hardest hit expo-haptics can give: Heavy and Rigid impacts stacked 12 ms apart (the first Heavy is the call that
 * fired it), then the system's Error buzz on top, which is the strongest pattern iOS has. The Taptic Engine may merge
 * hits this close; that is its limit.
 */
const SLAM = [
  [12, Haptics.ImpactFeedbackStyle.Rigid],
  [24, Haptics.ImpactFeedbackStyle.Heavy],
  [36, Haptics.ImpactFeedbackStyle.Rigid],
  [48, Haptics.ImpactFeedbackStyle.Heavy],
  [60, Haptics.ImpactFeedbackStyle.Rigid],
  [72, Haptics.ImpactFeedbackStyle.Heavy],
] as const;
function slam() {
  for (const [at, style] of SLAM) setTimeout(() => Haptics.impactAsync(style).catch(() => {}), at);
  setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}), 84);
}


function fire(kind: keyof typeof RANK) {
  const now = Date.now();
  const rank = RANK[kind];
  // Something as strong (or stronger) just played: this one would be a double buzz.
  if (now - last.at < WINDOW && rank <= last.rank) return;
  last = { at: now, rank };
  if (!enabled) return;
  engines[kind]().catch(() => {
    // Haptics are a nice-to-have; ignore devices without a Taptic Engine.
  });
}

/**
 * A button's default haptic: waits one tick so the action it triggers can play a stronger one
 * instead (then only that one plays).
 */
function soft(kind: 'tap' | 'select') {
  const rank = RANK[kind];
  if (pending && pendingRank >= rank) return;
  if (pending) clearTimeout(pending);
  pendingRank = rank;
  const firedBefore = last.at;
  pending = setTimeout(() => {
    pending = null;
    pendingRank = -1;
    if (last.at !== firedBefore && Date.now() - last.at < WINDOW) return;
    fire(kind);
  }, 0);
}

export const haptics = {
  /** Normal taps on buttons, cards, rows and icons. */
  tap: () => fire('tap'),
  /** Chips, tabs, steppers, segmented controls. */
  select: () => fire('select'),
  /** Ticking an ingredient or grocery, finishing a cooking step. */
  medium: () => fire('medium'),
  /** Finishing a dinner, a badge, the streak, the challenge, a save. */
  success: () => fire('success'),
  /** Delete, a timer ringing. */
  warning: () => fire('warning'),
  /** A stamp hitting the page. */
  stamp: () => fire('stamp'),
  /** One pulse of the buzz while holding to stamp: always Heavy, never held back by the one-at-a-time rule. */
  build: (rigid = false) => {
    if (enabled) Haptics.impactAsync(rigid ? Haptics.ImpactFeedbackStyle.Rigid : Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  },
  /**
   * A timer ringing: the same stacked Heavy and Rigid hits and Error buzz as the stamp, every time, never held back by the
   * one-at-a-time rule. The alarm calls it again and again until Stop.
   */
  alarm: () => {
    if (enabled) slam();
    if (enabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  },
  /** Older name for medium. */
  heavy: () => fire('medium'),
  /** For pressables: the default haptic, which yields to a stronger one fired by the action. */
  soft,
  /** What a pressable plays on press: taps and selections yield to the action's own haptic. */
  press: (kind: HapticKind) => (kind === 'tap' || kind === 'select' ? soft(kind) : fire(kind === 'heavy' ? 'medium' : kind)),
};
