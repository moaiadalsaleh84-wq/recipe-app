import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { autoPass } from '../lib/run';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';
import { Icon } from './Icon';
import { Text } from './Text';

const SHOWN_MS = 3600;

/**
 * "Life happens": when last week ended with no dinner and a run to protect, the pass keeps the run, once, and says so:
 * a solid pill at the top of the screen, under the status bar, with a soft shadow (never over the cards below).
 * Renders only that note.
 */
export function AutoPass() {
  const { hydrated, cooked, fun, addPassWeek } = useStore();
  const insets = useSafeAreaInsets();
  const [show, setShow] = useState(false);
  const done = useRef(false);
  useEffect(() => {
    if (!hydrated || done.current) return;
    const week = autoPass(cooked.map((c) => c.date), fun.passWeeks ?? [], new Date());
    done.current = true;
    if (!week) return;
    addPassWeek(week);
    // Not cancelled when the state changes: it is said once.
    setTimeout(() => {
      haptics.success();
      setShow(true);
      setTimeout(() => setShow(false), SHOWN_MS);
    }, 1400);
  }, [hydrated, cooked, fun.passWeeks, addPassWeek]);
  if (!show) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 4 }]}>
      <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} style={styles.pill} accessibilityRole="alert" accessibilityLiveRegion="polite" testID="pass-note">
        <Icon name="bookmarkFill" size={18} color={color.ink} />
        <Text style={[type.callout, styles.text]} numberOfLines={1} maxFontSizeMultiplier={1.2}>Your pass saved your run.</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 1000, elevation: 1000 },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 64, paddingHorizontal: 20, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: color.line, boxShadow: '0px 10px 28px -8px rgba(60,30,0,0.35), 0px 2px 6px rgba(60,30,0,0.12)' },
  text: { color: color.ink, fontWeight: '700' },
});
