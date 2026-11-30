/**
 * Toasts, built on sonner-native (Emil Kowalski's Sonner for React Native): swipe to dismiss,
 * stacking, Reduce Motion handled for us. The app keeps its own small API:
 *
 *   const toast = useToast();
 *   toast({ message: 'Saved' })
 *   toast({ message: 'Removed', action: { label: 'Undo', onPress: undo } })
 *
 * Dark card, cream text, 4 s, at the bottom: 12pt above the tab bar on the tabs, above the bottom
 * button bar elsewhere.
 */
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toaster, toast as sonner } from 'sonner-native';
import { haptics } from '../lib/haptics';
import { fonts, night } from '../theme';
import { Icon, type IconName } from './Icon';
import { useTabBarHeight } from './TabBar';

type ToastOptions = {
  message: string;
  icon?: IconName;
  tone?: 'success' | 'info' | 'warning';
  action?: { label: string; onPress: () => void };
  /** Kept for older call sites: sonner stacks toasts on its own. */
  queue?: boolean;
};

const ToastContext = createContext<(t: ToastOptions) => void>(() => {});

/** `const toast = useToast(); toast({ message: 'Saved' })` */
export const useToast = () => useContext(ToastContext);

const TONE_COLOR = { success: night.green, info: night.sky, warning: night.amber } as const;
const TONE_ICON: Record<'success' | 'info' | 'warning', IconName> = { success: 'checkCircle', info: 'info', warning: 'warning' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const show = useCallback((t: ToastOptions) => {
    const tone = t.tone ?? 'success';
    if (tone === 'warning') haptics.warning();
    else if (tone === 'success') haptics.success();
    sonner(t.message, {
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
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const tabBar = useTabBarHeight();
  const offset = segments[0] === '(tabs)' ? tabBar + 12 : insets.bottom + 88;
  return (
    <Toaster
      position="bottom-center"
      offset={offset}
      duration={4000}
      theme="dark"
      swipeToDismissDirection="left"
      visibleToasts={3}
      toastOptions={{
        style: { backgroundColor: night.card, borderColor: night.edge, borderWidth: 2, borderRadius: 16, borderCurve: 'continuous' },
        titleStyle: { fontFamily: fonts.interMedium, fontSize: 16, lineHeight: 21, color: night.text },
        actionButtonStyle: { backgroundColor: night.pinkTint, borderRadius: 10, paddingHorizontal: 12 },
        actionButtonTextStyle: { fontFamily: fonts.title, fontSize: 16, color: night.pink },
      }}
    />
  );
}
