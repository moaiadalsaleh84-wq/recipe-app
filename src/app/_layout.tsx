import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { Splash } from '../components/Splash';
import { CoverCleaner } from '../components/CoverCleaner';
import { ImportUpkeep } from '../components/ImportUpkeep';
import { StoreProvider, useStore } from '../state/store';
import { TimersProvider } from '../state/timers';
import { DevDevice } from '../components/DevDevice';
import { LookProvider } from '../components/mascot/look';
import { FoxBubbleHost } from '../components/mascot/FoxBubble';
import { FoxVarsSync } from '../components/mascot/FoxVarsSync';
import { useTheme } from '../theme';
import { fontFiles } from '../theme/brio';
import { DISPLAY } from '../theme/typography';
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
  // The title font (Bricolage Grotesque ExtraBold); everything else is SF Pro, the phone's own font (theme/typography.ts).
  // Plus the FontAwesome brand logos for the source badges on recipe cards (TikTok, Instagram, YouTube).
  const [fontsLoaded, fontError] = useFonts({
    [DISPLAY]: require('../../assets/fonts/BricolageDisplay-ExtraBold.ttf'),
    ...fontFiles,
    'FontAwesome6Brands-Regular': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Brands.ttf'),
  });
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
        primary: t.c.ink,
        background: t.c.bg,
        card: t.c.surface,
        text: t.c.ink,
        border: t.c.hairline,
        notification: t.c.ink,
      },
    };
  }, [t]);

  const sheet = {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.75, 1],
    sheetGrabberVisible: true,
    sheetCornerRadius: t.radii.sheet,
    contentStyle: { backgroundColor: t.c.bg },
  };

  // As tall as what's inside (components/FitSheet), so nothing is ever cut off at the bottom.
  const fitSheet = { ...sheet, sheetAllowedDetents: 'fitToContents' as const };

  // Import and Pro: a sheet you can swipe down. During the welcome quiz they're steps of it, so they fill
  // the screen and have their own Skip.
  const isStep = (params: object | undefined) => !!params && (('source' in params && params.source === 'onboarding') || ('from' in params && params.from === 'onboarding'));
  const popUp = (params: object | undefined) => {
    const step = isStep(params);
    return { presentation: step ? ('fullScreenModal' as const) : ('modal' as const), gestureEnabled: !step, animation: 'slide_from_bottom' as const, contentStyle: { backgroundColor: t.c.bg } };
  };

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.c.bg }}>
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
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.c.bg } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'none' }} />
                <Stack.Screen name="paywall" options={({ route }) => popUp(route.params)} />
                {/* Pages are pushed, sheets and full-screen moments slide up. Never a cross-fade between two screens. */}
                <Stack.Screen name="recipe/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="discover-search" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="recipe/new" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.c.bg } }} />
                {/* Import slides up from the tab bar's ＋; swipe it down or tap Close. */}
                <Stack.Screen name="import" options={({ route }) => (isStep(route.params) ? popUp(route.params) : fitSheet)} />
                <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="privacy" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.c.bg } }} />
                <Stack.Screen name="photo-credits" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.c.bg } }} />
                {/* Get ready + Cook mode: slides up full screen. No swipe-down here: one stray swipe mid-cook would close it (Close asks first).
                    transparentModal (Cook mode paints its own background): iOS keeps the page under it alive, so closing never shows a blank white page. */}
                <Stack.Screen name="cook/[id]" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
                {/* Your recipes (no longer a tab: it opens from Home). */}
                <Stack.Screen name="your-recipes" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="cookbook/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="plan-picker" options={sheet} />
                <Stack.Screen name="add-to-list" options={{ ...fitSheet, sheetGrabberVisible: false }} />
                <Stack.Screen name="add-items" options={fitSheet} />
                <Stack.Screen name="save-to-cookbook" options={fitSheet} />
                <Stack.Screen name="cookbook-edit" options={fitSheet} />
                <Stack.Screen name="goals" options={fitSheet} />
                <Stack.Screen name="fox-name" options={fitSheet} />
                <Stack.Screen name="delete-recipe" options={fitSheet} />
                <Stack.Screen name="cook-ingredients" options={fitSheet} />
                {/* My notes on a recipe: a small sheet to write in. */}
                <Stack.Screen name="recipe-notes" options={fitSheet} />
                <Stack.Screen name="progress" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="badges" options={{ animation: 'slide_from_right' }} />
                {/* Celebrations after cooking: full screen, they slide up; swipe down closes them (components/SwipeDown). */}
                <Stack.Screen name="streak" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
                <Stack.Screen name="challenge" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
                <Stack.Screen name="recap" options={{ presentation: 'modal' }} />
                <Stack.Screen name="reminder" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="report/[id]" options={fitSheet} />
                <Stack.Screen name="publish/[id]" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.c.bg } }} />
                <Stack.Screen name="admin" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.c.bg } }} />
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
      <Splash />
    </GestureHandlerRootView>
  );
}
