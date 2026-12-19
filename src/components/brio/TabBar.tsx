import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { showPaywall, useProGate } from '../../lib/pro';
import { PRESS, usePress } from '../../motion';
import { emitTabReselect, useTabBarBottom } from '../../navigation/tabs';
import { color } from '../../theme/brio';
import { sans } from '../../theme/typography';
import { Text } from '../Text';
import { ListIcon, PlusIcon, RecipesIcon, TodayIcon, WallIcon } from './TabIcons';

/** By route name in app/(tabs). The List's route is still called groceries. */
const TABS = {
  index: { label: 'Today', Icon: TodayIcon },
  recipes: { label: 'Recipes', Icon: RecipesIcon },
  groceries: { label: 'List', Icon: ListIcon },
  wall: { label: 'Wall', Icon: WallIcon },
} as const;
const IDLE = '#3D3A34';

/** The floating glass pill with the four tabs, and the round black + for saving a recipe. Pages scroll under it. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const bottom = useTabBarBottom();
  return (
    <View style={[styles.bar, { bottom }]}>
      <View style={styles.pill} accessibilityRole="tablist">
        <View style={styles.glass}>
          <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
          <View style={styles.milk} />
        </View>
        {state.routes.map((route, i) => {
          const tab = TABS[route.name as keyof typeof TABS];
          if (!tab) return null;
          const on = state.index === i;
          const press = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (on) return emitTabReselect(route.name);
            if (event.defaultPrevented) return;
            haptics.select();
            navigateToTab(route.key);
          };
          return (
            <Pressable key={route.key} onPress={press} style={[styles.tab, on && styles.on]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label} testID={`tab-${route.name}`}>
              <tab.Icon color={on ? color.ink : IDLE} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.label, { color: on ? color.ink : IDLE }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <SaveButton />
    </View>
  );
}

/** + opens the add-recipe sheet (its new look comes in step 12). */
function SaveButton() {
  const { canImport } = useProGate();
  const press = usePress({ scale: PRESS.base });
  return (
    <Pressable
      onPress={() => {
        haptics.soft('tap');
        if (canImport) router.push('/import');
        else showPaywall('imports');
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityRole="button"
      accessibilityLabel="Save a recipe"
      testID="tab-add">
      <Animated.View style={[styles.add, press.style]}>
        <PlusIcon color={color.butter} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 14, maxWidth: 500, marginHorizontal: 'auto', pointerEvents: 'box-none' },
  pill: { flex: 1, height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, borderRadius: 32, boxShadow: '0px 0px 0px 0.5px rgba(0,0,0,0.10), 0px 10px 30px rgba(0,0,0,0.12)' },
  // The blur is clipped to the pill on its own, so the pill's shadow isn't.
  glass: { ...StyleSheet.absoluteFill, borderRadius: 32, overflow: 'hidden', pointerEvents: 'none' },
  milk: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.3)', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.9)' },
  tab: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 1 },
  on: { backgroundColor: 'rgba(255,210,63,0.9)' },
  label: { ...sans.semibold, fontSize: 10.5, lineHeight: 13 },
  add: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: color.ink, boxShadow: '0px 10px 24px rgba(0,0,0,0.28), inset 0px 1px 0px rgba(255,255,255,0.25)' },
});
