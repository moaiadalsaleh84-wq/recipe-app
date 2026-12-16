/**
 * Toasts, built on sonner-native (Emil Kowalski's Sonner for React Native): swipe to dismiss,
 * stacking, Reduce Motion handled for us. The app keeps its own small API:
 *
 *   const toast = useToast();
 *   toast({ message: 'Saved' })
 *   toast({ message: 'Removed', action: { label: 'Undo', onPress: undo } })
 *
 * Keep the text to ONE line on a small phone: about 34 characters, or 23 next to a button; put names
 * through shortName() (lib/text).
 *
 * A card (surface, line border, soft shadow) with an icon, one line and its button on the same row, at the top just under the
 * status bar (never over the tab bar or a screen's main button), gone after 2 s; swipe it up to
 * dismiss sooner. Light or dark follows the app. One at a time: a new toast replaces the one
 * showing (and starts its 2 s again), so tapping fast never piles them up.
 */
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toaster, toast as sonner } from 'sonner-native';
import { haptics } from '../../lib/haptics';
import { card, isDarkScheme, night, radii, roles, typography } from '../../theme';
import { Icon, type IconName } from '../Icon';

type ToastOptions = {
  message: string;
  icon?: IconName;
  tone?: 'success' | 'info' | 'warning';
  action?: { label: string; onPress: () => void };
  /** Kept for older call sites: only one toast shows at a time (a new one replaces it). */
  queue?: boolean;
};

/** Every toast shares this id, so a new one updates the one on screen instead of stacking. */
const ONE_TOAST = 'app-toast';

const ToastContext = createContext<(t: ToastOptions) => void>(() => {});

/** `const toast = useToast(); toast({ message: 'Saved' })` */
export const useToast = () => useContext(ToastContext);

const TONE_COLOR = { success: roles.success, info: roles.inkSoft, warning: roles.danger } as const;
const TONE_ICON: Record<'success' | 'info' | 'warning', IconName> = { success: 'checkCircle', info: 'info', warning: 'warning' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const show = useCallback((t: ToastOptions) => {
    const tone = t.tone ?? 'success';
    if (tone === 'warning') haptics.warning();
    else if (tone === 'success') haptics.success();
    sonner(t.message, {
      id: ONE_TOAST,
      icon: <Icon name={t.icon ?? TONE_ICON[tone]} size={20} color={TONE_COLOR[tone]} />,
      action: t.action ? { label: t.action.label, onClick: () => t.action?.onPress() } : undefined,
    });
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <AppToaster />
    </ToastContext.Provider>
  );
}

function AppToaster() {
  // sonner's offset replaces the safe area instead of adding to it, so the status bar's height is added here.
  const insets = useSafeAreaInsets();
  return (
    <Toaster
      position="top-center"
      offset={insets.top + 8}
      duration={2000}
      theme={isDarkScheme ? 'dark' : 'light'}
      swipeToDismissDirection="up"
      visibleToasts={1}
      toastOptions={{
        style: { ...card, borderRadius: radii.card, borderCurve: 'continuous' },
        // Icon, text and the action button on one row (sonner puts the button under the text).
        textContainerStyle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
        titleStyle: { ...typography.body, color: roles.ink, flex: 1 },
        buttonsStyle: { marginTop: 0 },
        actionButtonStyle: { backgroundColor: roles.surface, borderWidth: 1, borderColor: roles.border, borderRadius: radii.button, paddingHorizontal: 12, alignSelf: 'center' },
        actionButtonTextStyle: { ...typography.headline, color: night.pink },
      }}
    />
  );
}
