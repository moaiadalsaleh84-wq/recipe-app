/**
 * Toasts, built on sonner-native (Emil Kowalski's Sonner for React Native): swipe to dismiss,
 * stacking, Reduce Motion handled for us. The app keeps its own small API:
 *
 *   const toast = useToast();
 *   toast({ message: 'Saved' })
 *   toast({ message: 'Removed', action: { label: 'Undo', onPress: undo } })
 *
 * A card (surface, line border, soft shadow) with an icon and one line, at the top just under the
 * status bar (never over the tab bar or a screen's main button), gone after 2 s; swipe it up to
 * dismiss sooner. Light or dark follows the app.
 */
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { Toaster, toast as sonner } from 'sonner-native';
import { haptics } from '../../lib/haptics';
import { card, isDarkScheme, night, radii, roles, typography } from '../../theme';
import { Icon, type IconName } from '../Icon';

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

const TONE_COLOR = { success: roles.success, info: roles.inkSoft, warning: roles.danger } as const;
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
  // sonner adds the status bar's height itself; 8pt more below it.
  return (
    <Toaster
      position="top-center"
      offset={8}
      duration={2000}
      theme={isDarkScheme ? 'dark' : 'light'}
      swipeToDismissDirection="up"
      visibleToasts={3}
      toastOptions={{
        style: { ...card, borderRadius: radii.card, borderCurve: 'continuous' },
        titleStyle: { ...typography.body, color: roles.ink },
        actionButtonStyle: { backgroundColor: night.pinkTint, borderRadius: radii.button, paddingHorizontal: 12 },
        actionButtonTextStyle: { ...typography.headline, color: night.pink },
      }}
    />
  );
}
