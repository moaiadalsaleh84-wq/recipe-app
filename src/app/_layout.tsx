import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { EntitlementSync } from '../components/EntitlementSync';
import { CelebrationProvider } from '../components/Celebration';
import { ProgressWatcher } from '../components/ProgressWatcher';
import { ReminderSync } from '../components/ReminderSync';
import { SoundSync } from '../components/SoundSync';
import { NotificationTaps } from '../components/NotificationTaps';
import { ToastProvider } from '../components/Toast';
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
  // Bricolage Grotesque, cut from the variable font at its display optical size (assets/fonts: the
  // condensed 78% headline cut and the normal-width weights), IBM Plex Mono (labels, amounts) and
  // Inter (body). If they fail to load, the system font takes over.
  const [fontsLoaded, fontError] = useFonts({
    'BricolageCondensed-ExtraBold': require('../../assets/fonts/BricolageCondensed-ExtraBold.ttf'),
    'BricolageDisplay-Medium': require('../../assets/fonts/BricolageDisplay-Medium.ttf'),
    'BricolageDisplay-SemiBold': require('../../assets/fonts/BricolageDisplay-SemiBold.ttf'),
    'BricolageDisplay-Bold': require('../../assets/fonts/BricolageDisplay-Bold.ttf'),
    'BricolageDisplay-ExtraBold': require('../../assets/fonts/BricolageDisplay-ExtraBold.ttf'),
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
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

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.colors.background }}>
      <ThemeProvider value={navTheme}>
        <DevDevice>
        <LookProvider>
        <StoreProvider>
          <ToastProvider>
          <BottomSheetModalProvider>
            <StatusBar style={t.isDark ? 'light' : 'dark'} />
            <Hydrated>
              <TimersProvider>
              <CelebrationProvider>
              <ProgressWatcher />
              <ReminderSync />
              <FoxVarsSync />
              <SoundSync />
              <NotificationTaps />
              <EntitlementSync />
              <ImportUpkeep />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.background } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
                <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
                <Stack.Screen name="recipe/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="recipe/new" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                {/* Import slides up full screen and can be swiped down to close (iOS). */}
                <Stack.Screen name="import" options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical', animationDuration: 380, contentStyle: { backgroundColor: t.colors.background } }} />
                <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
                <Stack.Screen name="privacy" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                <Stack.Screen name="photo-credits" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                {/* Get ready + Cook mode: slides up full screen. No swipe-down here: one stray swipe mid-cook would close it (Close asks first). */}
                <Stack.Screen name="cook/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', animationDuration: 380, gestureEnabled: false }} />
                <Stack.Screen name="cookbook/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="plan-picker" options={sheet} />
                <Stack.Screen name="add-to-list" options={{ ...sheet, sheetGrabberVisible: false }} />
                <Stack.Screen name="add-items" options={{ ...sheet, sheetAllowedDetents: [0.6, 1] }} />
                <Stack.Screen name="save-to-cookbook" options={sheet} />
                <Stack.Screen name="buddy-pick" options={{ ...sheet, sheetAllowedDetents: [0.85] }} />
                <Stack.Screen name="cookbook-edit" options={{ ...sheet, sheetAllowedDetents: [0.45] }} />
                <Stack.Screen name="progress" options={{ animation: 'slide_from_right' }} />
                {/* Celebrations after cooking, and the weekly recap: full screen, they fade in. */}
                <Stack.Screen name="streak" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="challenge" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="recap" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                <Stack.Screen name="reminder" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="report/[id]" options={{ ...sheet, sheetAllowedDetents: [0.6] }} />
                <Stack.Screen name="publish/[id]" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
                <Stack.Screen name="admin" options={{ presentation: 'modal', contentStyle: { backgroundColor: t.colors.groupedBackground } }} />
              </Stack>
              {/* The fox's tap bubbles, above every screen. */}
              <FoxBubbleHost />
              </CelebrationProvider>
              </TimersProvider>
            </Hydrated>
          </BottomSheetModalProvider>
          </ToastProvider>
        </StoreProvider>
        </LookProvider>
        </DevDevice>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
