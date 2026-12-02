import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Easing, View } from 'react-native';
import type { BottomTabNavigationOptions } from 'expo-router/tabs';

import { TabBar } from '../../components/TabBar';
import { useStore } from '../../state/store';
import { useTheme } from '../../theme';

type BottomTabSceneStyleInterpolator = NonNullable<BottomTabNavigationOptions['sceneStyleInterpolator']>;

/** The tab cross-fade: 180 ms, strong ease-out (the same curve as motion.ts EASE_OUT). */
const TAB_FADE = { animation: 'timing' as const, config: { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) } };
/**
 * Cross-fade with a tiny upward drift: the new tab rises 6pt into place while it fades in. Runs on
 * the native driver (the navigator's own animation, off the JS thread).
 */
const fadeUp: BottomTabSceneStyleInterpolator = ({ current }) => ({
  sceneStyle: {
    opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
    transform: [{ translateY: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [6, 0, 6] }) }],
  },
});

/** Five tabs with the app's own tab bar (see components/TabBar): Home, Explore, Cookbook, Plan, Groceries. Profile opens from the avatar on Home. */
export default function TabsLayout() {
  const t = useTheme();
  const { onboarded } = useStore();

  // First launch: the welcome quiz.
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      {/* Switching tabs: the content cross-fades in 180 ms with a 6pt upward drift; the tab bar's square slides. */}
      <Tabs screenOptions={{ headerShown: false, animation: 'fade', transitionSpec: TAB_FADE, sceneStyleInterpolator: fadeUp, sceneStyle: { backgroundColor: t.colors.background } }} tabBar={(props) => <TabBar {...props} />}>
        <Tabs.Screen name="(recipes)" />
        <Tabs.Screen name="explore" />
        <Tabs.Screen name="cookbook" />
        <Tabs.Screen name="plan" />
        <Tabs.Screen name="groceries" />
      </Tabs>
    </View>
  );
}
