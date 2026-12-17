import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { EntitlementSync } from '../components/EntitlementSync';
import { CelebrationProvider } from '../components/Celebration';
import { FinishReturn } from '../components/FinishReturn';
import { ProgressWatcher } from '../components/ProgressWatcher';
import { ReminderSync } from '../components/ReminderSync';
import { SoundSync } from '../components/SoundSync';
import { NotificationTaps } from '../components/NotificationTaps';
import { ToastProvider } from '../components/ui/Toast';
import { CoverCleaner } from '../components/CoverCleaner';
import { ImportUpkeep } from '../components/ImportUpkeep';
import { StoreProvider, useStore } from '../state/store';
import { TimersProvider } from '../state/timers';
import { DevDevice } from '../components/DevDevice';
import { LookProvider } from '../components/mascot/look';
import { FoxBubbleHost } from '../components/mascot/FoxBubble';
import { FoxVarsSync } from '../components/mascot/FoxVarsSync';
import { loadAppearance, useTheme } from '../theme';
import { prefetchFoxArt } from '../lib/prefetch';

// Keep the splash screen up until the fonts are loaded, so text never flashes in the wrong font.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** Waits for saved data to load so screens never flash default content. */
function Hydrated({ children }: { children: ReactNode }) {
  const { hydrated } = useStore();
  return hydrated ? children : null;
}

export default function RootLayout() {
  const t = useTheme();
  // One family: Nunito 600–900 (see theme/typography.ts). If it fails to load, the system font takes over.
  // Plus the FontAwesome brand logos for the source badges on recipe cards (TikTok, Instagram, YouTube).
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    'FontAwesome6Brands-Regular': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Brands.ttf'),
  });
  useEffect(loadAppearance, []);
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  // Every fox pose, ready before he first changes pose.
  useEffect(prefetchFoxArt, []);

  const navTheme = useMemo(() => {
    const base = t.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: t.colors.tint,
        background: t.colors.background,
        card: t.colors.cell,
        text: t.colors.label,
        border: t.colors.separator,
        notification: t.colors.accent,
      },
    };
  }, [t]);

  const sheet = {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.75, 1],
    sheetGrabberVisible: true,
    sheetCornerRadius: t.radius.xl,
    contentStyle: { backgroundColor: t.colors.groupedBackground },
  };

  // As tall as what's inside (components/FitSheet), so nothing is ever cut off at the bottom.
  const fitSheet = { ...sheet, sheetAllowedDetents: 'fitToContents' as const };

  // Import and Pro: a sheet you can swipe down. During the welcome quiz they're steps of it, so they fill
  // the screen and have their own Skip.
  const popUp = (params: object | undefined) => {
    const step = !!params && (('source' in params && params.source === 'onboarding') || ('from' in params && params.from === 'onboarding'));
    return { presentation: step ? ('fullScreenModal' as const) : ('modal' as const), gestureEnabled: !step, animation: 'slide_from_bottom' as const, contentStyle: { backgroundColor: t.colors.background } };
  };

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.colors.background }}>
      <ThemeProvider value={navTheme}>
        <DevDevice>
        <LookProvider>
        <StoreProvider>
          <ToastProvider>
            <StatusBar style={t.isDark ? 'light' : 'dark'} />
            <Hydrated>
              <TimersProvider>
              <CelebrationProvider>
              <ProgressWatcher />
              <FinishReturn />
              <ReminderSync />
              <FoxVarsSync />
              <SoundSync />
              <NotificationTaps />
              <EntitlementSync />
              <ImportUpkeep />
              <CoverCleaner />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.background } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
                <Stack.Screen name="paywall" options={({ route }) => popUp(route.params)} />
                {/* From Discover's feed it fades in under the photo you tapped, which then shrinks into the header. */}
                <Stack.Screen name="recipe/[id]" options={({ route }) => ({ animation: (route.params as { from?: string } | undefined)?.from === 'reel' ? 'fade' : 'slide_from_right' })} />
                <Stack.Screen name="discover-search" options={{ animation: 'fade' }} />
                <Stack.Screen name="recipe/new" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                {/* Import slides up from the tab bar's ＋; swipe it down or tap Close. */}
                <Stack.Screen name="import" options={({ route }) => popUp(route.params)} />
                <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
                <Stack.Screen name="privacy" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                <Stack.Screen name="photo-credits" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                {/* Get ready + Cook mode: slides up full screen. No swipe-down here: one stray swipe mid-cook would close it (Close asks first).
                    transparentModal (Cook mode paints its own background): iOS keeps the page under it alive, so closing never shows a blank white page. */}
                <Stack.Screen name="cook/[id]" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
                {/* Your recipes (no longer a tab: it opens from Home). */}
                <Stack.Screen name="cookbook/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="plan-picker" options={sheet} />
                <Stack.Screen name="add-to-list" options={{ ...fitSheet, sheetGrabberVisible: false }} />
                <Stack.Screen name="add-items" options={fitSheet} />
                <Stack.Screen name="save-to-cookbook" options={fitSheet} />
                <Stack.Screen name="cookbook-edit" options={fitSheet} />
                <Stack.Screen name="goals" options={fitSheet} />
                <Stack.Screen name="delete-recipe" options={fitSheet} />
                <Stack.Screen name="cook-ingredients" options={fitSheet} />
                {/* My notes on a recipe: a small sheet to write in. */}
                <Stack.Screen name="recipe-notes" options={fitSheet} />
                <Stack.Screen name="progress" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="badges" options={{ animation: 'slide_from_right' }} />
                {/* Celebrations after cooking: full screen, they fade in; swipe down closes them (components/SwipeDown). */}
                <Stack.Screen name="streak" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="challenge" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="recap" options={{ presentation: 'modal' }} />
                <Stack.Screen name="reminder" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="report/[id]" options={fitSheet} />
                <Stack.Screen name="publish/[id]" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                <Stack.Screen name="admin" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
              </Stack>
              {/* The fox's tap bubbles, above every screen. */}
              <FoxBubbleHost />
              </CelebrationProvider>
              </TimersProvider>
            </Hydrated>
          </ToastProvider>
        </StoreProvider>
        </LookProvider>
        </DevDevice>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
