import { Redirect, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';

import { haptics } from '../../lib/haptics';
import { showPaywall, useProGate } from '../../lib/pro';
import { emitTabReselect } from '../../navigation/tabs';
import { useStore } from '../../state/store';
import { alpha, fonts, roles } from '../../theme';

/** Brio's own tab icons (assets/tabs, drawn from the SVGs in assets/tabs/source): chunky outlines, filled when selected. Tinted by the bar. */
const TAB_ICON = {
  home: { default: require('../../../assets/tabs/home.png'), selected: require('../../../assets/tabs/home-fill.png') },
  discover: { default: require('../../../assets/tabs/discover.png'), selected: require('../../../assets/tabs/discover-fill.png') },
  import: { default: require('../../../assets/tabs/import.png'), selected: require('../../../assets/tabs/import-fill.png') },
  plan: { default: require('../../../assets/tabs/plan.png'), selected: require('../../../assets/tabs/plan-fill.png') },
  groceries: { default: require('../../../assets/tabs/groceries.png'), selected: require('../../../assets/tabs/groceries-fill.png') },
};

/**
 * The real iOS tab bar (Liquid Glass on iOS 26): Home · Discover · ＋ Import · Plan · Groceries.
 * Brio's own icons (chunky outlines, filled when active) with small SF Pro labels that always fit; the active tab is orange. The middle ＋ looks like the others and opens Import; it never becomes the selected tab.
 * Every tab tap: a selection haptic.
 * Your recipes are on Home; Profile from the avatar on Home.
 * On Discover's feed the whole bar is in dark mode, so it stays dark whatever photo is showing.
 */
export default function TabsLayout() {
  const { onboarded, profile } = useStore();
  const dark = usePathname() === '/explore' && profile.discover !== 'grid';
  const idle = dark ? alpha(roles.onBrand, 0.62) : roles.ink2;
  const on = roles.brand;
  const { canImport } = useProGate();
  useWebTabBarAtBottom();

  // First launch: the welcome quiz.
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <NativeTabs
      tintColor={on}
      iconColor={{ default: idle, selected: on }}
      labelStyle={{ default: { ...fonts.medium, fontSize: 12, color: idle }, selected: { ...fonts.semibold, fontSize: 12, color: on } }}
      backgroundColor={dark ? roles.night : roles.bg}
      unstable_nativeProps={{ colorScheme: dark ? 'dark' : 'light' }}
      screenListeners={({ navigation, route }) => ({
        tabPress: () => {
          haptics.select();
          // The tab you're already on: back to the top.
          if (navigation.isFocused()) emitTabReselect(route.name);
        },
      })}
    >
      <NativeTabs.Trigger name="(recipes)">
        <NativeTabs.Trigger.Icon src={TAB_ICON.home} renderingMode="template" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Icon src={TAB_ICON.discover} renderingMode="template" />
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* Not a real tab: tapping it opens Import (disabled = the tab bar never selects it). */}
      <NativeTabs.Trigger
        name="add"
        disabled
        accessibilityLabel="Import a recipe"
        testID="tab-import"
        listeners={{ tabPress: () => (canImport ? router.push('/import') : showPaywall('imports')) }}
      >
        <NativeTabs.Trigger.Icon src={TAB_ICON.import} renderingMode="template" />
        <NativeTabs.Trigger.Label>Import</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="plan">
        <NativeTabs.Trigger.Icon src={TAB_ICON.plan} renderingMode="template" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="groceries">
        <NativeTabs.Trigger.Icon src={TAB_ICON.groceries} renderingMode="template" />
        <NativeTabs.Trigger.Label>Groceries</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

/**
 * Web only (the browser preview): NativeTabs draws its tabs as a pill floating at the top, over the
 * page titles, too wide for a phone. Move it to the bottom, where the iPhone's tab bar is, each tab the same width.
 */
function useWebTabBarAtBottom() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('tabs-at-bottom')) return;
    const style = document.createElement('style');
    style.id = 'tabs-at-bottom';
    style.textContent = "[class*='navigationMenuRoot'] { top: auto !important; bottom: 0; left: 0; right: 0; transform: none !important; max-width: none !important; height: 49px !important; border-radius: 0 !important; padding: 0 4px !important; } [class*='navigationMenuTrigger'] { flex: 1 1 0; padding: 0 2px !important; background: none !important; } [class*='tabText'] { font-size: 12px !important; }";
    document.head.appendChild(style);
  }, []);
}
