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
 * Monochrome SF Symbols: inactive inkFaint outlines, the active tab brand orange and filled.
 * The middle ＋ is always brand orange and opens Import as a full-screen modal; it never becomes the
 * selected tab (on iOS 27 it gets its own surface in the bar). Every tab tap: a selection haptic.
 * Your recipes are on Home; Profile from the avatar on Home.
 * On Discover's feed the whole bar is in dark mode, so it stays dark whatever photo is showing.
 */
export default function TabsLayout() {
  const { onboarded, profile } = useStore();
  const dark = usePathname() === '/explore' && profile.discover !== 'grid';
  const idle = dark ? alpha(roles.onBrand, 0.72) : roles.inkFaint;
  const { canImport } = useProGate();
  useWebTabBarAtBottom();

  // First launch: the welcome quiz.
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <NativeTabs
      tintColor={roles.brand}
      iconColor={{ default: idle, selected: roles.brand }}
      labelStyle={{ default: { fontFamily: fonts.bold, color: idle }, selected: { fontFamily: fonts.extrabold, color: roles.brand } }}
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
        prominent
        accessibilityLabel="Import a recipe"
        testID="tab-import"
        listeners={{ tabPress: () => (canImport ? router.push('/import') : showPaywall('imports')) }}
      >
        {/* Its own colors (an orange circle with a white plus), whatever the tab colors are. */}
        <NativeTabs.Trigger.Icon src={require('../../../assets/tabs/import.png')} renderingMode="original" />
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
 * page titles. Move it to the bottom, where the iPhone's tab bar is.
 */
function useWebTabBarAtBottom() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('tabs-at-bottom')) return;
    const style = document.createElement('style');
    style.id = 'tabs-at-bottom';
    style.textContent = '[class*="navigationMenuRoot"] { top: auto !important; bottom: 16px; }';
    document.head.appendChild(style);
  }, []);
}
