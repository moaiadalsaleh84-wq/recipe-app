import { Redirect, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';

import { haptics } from '../../lib/haptics';
import { showPaywall, useProGate } from '../../lib/pro';
import { emitTabReselect } from '../../navigation/tabs';
import { useStore } from '../../state/store';
import { alpha, fonts, roles } from '../../theme';

/**
 * The real iOS tab bar (Liquid Glass on iOS 26): Home · Discover · ＋ Import · Plan · Groceries.
 * Quiet: grey outlines with small SF Pro labels that always fit; the active tab is black and filled (white on
 * Discover). The middle ＋ looks like the others and opens Import; it never becomes the selected tab.
 * Every tab tap: a selection haptic.
 * Your recipes are on Home; Profile from the avatar on Home.
 * On Discover's feed the whole bar is in dark mode, so it stays dark whatever photo is showing.
 */
export default function TabsLayout() {
  const { onboarded, profile } = useStore();
  const dark = usePathname() === '/explore' && profile.discover !== 'grid';
  const idle = dark ? alpha(roles.onBrand, 0.62) : roles.inkSoft;
  const on = dark ? roles.onBrand : roles.ink;
  const { canImport } = useProGate();
  useWebTabBarAtBottom();

  // First launch: the welcome quiz.
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <NativeTabs
      tintColor={on}
      iconColor={{ default: idle, selected: on }}
      labelStyle={{ default: { ...fonts.medium, fontSize: 10, color: idle }, selected: { ...fonts.semibold, fontSize: 10, color: on } }}
      backgroundColor={dark ? roles.ink : roles.bg}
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
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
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
        <NativeTabs.Trigger.Icon sf="plus" md="add" />
        <NativeTabs.Trigger.Label>Import</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="plan">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="groceries">
        <NativeTabs.Trigger.Icon sf={{ default: 'bag', selected: 'bag.fill' }} md="shopping_bag" />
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
