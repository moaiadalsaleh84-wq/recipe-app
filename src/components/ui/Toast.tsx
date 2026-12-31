/**
 * Toasts, built on sonner-native (Emil Kowalski's Sonner for React Native): swipe to dismiss,
 * stacking, Reduce Motion handled for us. The app keeps its own small API:
 *
 *   const toast = useToast();
 *   toast({ message: 'Saved' })
 *   toast({ message: 'Saved to your recipes', action: { label: 'Open', onPress: open } })
 *
 * Keep the text to ONE line on a small phone: about 34 characters, or 23 next to a button; put names
 * through shortName() (lib/text). "Undo" only after deleting or hiding a recipe: small actions just happen.
 *
 * A small pill (an icon and one line), gone in under 2 s. It never covers a title or a button: on the tabs it
 * sits just above the tab bar (swipe it sideways to dismiss); on other pages, below the buttons at the top
 * (swipe it up). Touches go straight through it (unless it has a button of its own). One at a time: a new one
 * replaces the one showing, so tapping fast never piles them up.
 */
import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toaster, toast as sonner } from 'sonner-native';
import { haptics } from '../../lib/haptics';
import { EASE_OUT, fadeInReduced } from '../../motion';
import { box, isDarkScheme, radii, roles, typography } from '../../theme';
import { toastMotion } from '../../theme/motion';
import { useTabBarHeight } from '../../navigation/tabs';
import { Icon, type IconName } from '../Icon';
import { Text } from '../Text';
import { PressableScale } from './PressableScale';

type ToastOptions = {
  message: string;
  icon?: IconName;
  tone?: 'success' | 'info' | 'warning';
  action?: { label: string; onPress: () => void };
  /** How long it stays (default 1.8 s). */
  ms?: number;
  /** False: what you tapped already buzzed. */
  haptic?: boolean;
  /** Always at the bottom above the tab bar, whatever page is under it (a sheet has just closed: the page is still changing, and one toast must not show in two places). */
  bottom?: boolean;
  /** Kept for older call sites: only one toast shows at a time (a new one replaces it). */
  queue?: boolean;
};

/** Every toast shares this id, so a new one updates the one on screen instead of stacking. */
const ONE_TOAST = 'app-toast';
const TOAST_MS = toastMotion.stays;

/** At the top it comes in sliding down 12 pt while fading in (180 ms), and leaves back up, a little quicker. */
function toastIn() {
  'worklet';
  const to = { duration: toastMotion.ms, easing: EASE_OUT };
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -toastMotion.distance }] },
    animations: { opacity: withTiming(1, to), transform: [{ translateY: withTiming(0, to) }] },
  };
}
function toastOut() {
  'worklet';
  const to = { duration: 150, easing: EASE_OUT };
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, to), transform: [{ translateY: withTiming(-toastMotion.distance, to) }] },
  };
}
/** Above the tab bar: the same, from below. */
function toastUpIn() {
  'worklet';
  const to = { duration: toastMotion.ms, easing: EASE_OUT };
  return {
    initialValues: { opacity: 0, transform: [{ translateY: toastMotion.distance }] },
    animations: { opacity: withTiming(1, to), transform: [{ translateY: withTiming(0, to) }] },
  };
}
function toastUpOut() {
  'worklet';
  const to = { duration: 150, easing: EASE_OUT };
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: { opacity: withTiming(0, to), transform: [{ translateY: withTiming(toastMotion.distance, to) }] },
  };
}
const TOAST_ANIMATION = { enter: toastIn, exit: toastOut };
const TOAST_UP_ANIMATION = { enter: toastUpIn, exit: toastUpOut };

const ToastContext = createContext<(t: ToastOptions) => void>(() => {});

/** `const toast = useToast(); toast({ message: 'Saved' })` */
export const useToast = () => useContext(ToastContext);

const TONE_COLOR = { success: roles.success, info: roles.ink2, warning: roles.danger } as const;
const TONE_ICON: Record<'success' | 'info' | 'warning', IconName> = { success: 'checkCircle', info: 'info', warning: 'warning' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [tappable, setTappable] = useState(false);
  const [pinned, setPinned] = useState(false);
  const show = useCallback((t: ToastOptions) => {
    setTappable(!!t.action);
    setPinned(!!t.bottom);
    const tone = t.tone ?? 'success';
    if (t.haptic === false) {
      // Nothing more to feel.
    } else if (tone === 'warning') haptics.warning();
    else if (tone === 'success') haptics.success();
    sonner.custom(<Pill {...t} tone={tone} />, { id: ONE_TOAST, duration: t.ms ?? TOAST_MS });
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <AppToaster tappable={tappable} pinned={pinned} />
    </ToastContext.Provider>
  );
}

function Pill({ message, icon, tone = 'success', action }: ToastOptions) {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  return (
    <View pointerEvents="box-none" style={[styles.row, { width }]}>
      {/* With Reduce Motion sonner shows it without moving; it still fades in (150 ms). */}
      <Animated.View entering={reduce ? fadeInReduced() : undefined} style={styles.pill} accessibilityRole="alert" testID="toast">
        <Icon name={icon ?? TONE_ICON[tone]} size={18} color={TONE_COLOR[tone]} />
        <Text style={[typography.callout, { color: roles.ink, flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2}>
          {message}
        </Text>
        {action && (
          <PressableScale
            onPress={() => {
              sonner.dismiss(ONE_TOAST);
              action.onPress();
            }}
            hitSlop={12}
            accessibilityRole="button"
          >
            <Text style={[typography.headline, { color: roles.ink }]}>{action.label}</Text>
          </PressableScale>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
  row: { alignItems: 'center', paddingHorizontal: 16 },
  pill: { ...box, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 8, paddingHorizontal: 20, borderRadius: radii.full },
});

/** The tabs: their top is a big title, so the toast sits just above the tab bar instead (never over a title). */
const TAB_PAGES = ['/', '/recipes', '/groceries', '/wall'];
/** Under a row of buttons at the top of the screen. */
const BELOW_BUTTONS = 60;

function TouchThrough({ children }: { children: ReactNode }) {
  return <View pointerEvents="none" style={styles.wide}>{children}</View>;
}
function Touchable({ children }: { children: ReactNode }) {
  return <View pointerEvents="box-none" style={styles.wide}>{children}</View>;
}

function AppToaster({ tappable, pinned }: { tappable: boolean; pinned: boolean }) {
  // sonner's offset replaces the safe area instead of adding to it, so the status bar's height is added here.
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const tabBar = useTabBarHeight();
  // A cookbook's page has no bottom bar either, and its messages (Renamed, Removed) would crowd its big title at the top.
  const lowPage = !TAB_PAGES.includes(path) && path.startsWith('/cookbook/');
  const onTab = TAB_PAGES.includes(path) || lowPage || pinned;
  return (
    <Toaster
      position={onTab ? 'bottom-center' : 'top-center'}
      offset={lowPage && !pinned ? insets.bottom + 24 : onTab ? tabBar + 12 : insets.top + BELOW_BUTTONS}
      ToastWrapper={tappable ? Touchable : TouchThrough}
      duration={TOAST_MS}
      theme={isDarkScheme ? 'dark' : 'light'}
      swipeToDismissDirection={onTab ? 'left' : 'up'}
      animation={onTab ? TOAST_UP_ANIMATION : TOAST_ANIMATION}
      visibleToasts={1}
    />
  );
}
