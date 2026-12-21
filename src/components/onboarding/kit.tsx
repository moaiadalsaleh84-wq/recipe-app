/** Parts every onboarding screen shares: the top bar with its chapters, and the title block. */
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useEffect } from 'react';
import Svg, { Path } from 'react-native-svg';
import { haptics } from '../../lib/haptics';
import { springs } from '../../motion';
import { color, type } from '../../theme/brio';
import { smallHead, useCompact } from '../brio/compact';
import { Text } from '../Text';
import { RiseText } from './motion';

const CHAPTERS = ['About you', 'Your kitchen', 'One-tap saving', 'Your plan'];

type TopBarProps = { chapter: number; fraction: number; dark?: boolean; butter?: boolean; onBack: () => void; onSkip?: () => void; skipLabel?: string };

/** How full the four bars were last time, so a new screen's bar carries on from there. */
let shown = 0;

export function TopBar({ chapter, fraction, dark, butter, onBack, onSkip, skipLabel = 'Skip' }: TopBarProps) {
  const reduce = useReducedMotion();
  const filled = useSharedValue(shown);
  useEffect(() => {
    shown = chapter + fraction;
    filled.set(reduce ? shown : withSpring(shown, springs.fill));
  }, [chapter, fraction, reduce, filled]);
  return (
    <View style={styles.top}>
      <Pressable
        onPress={() => {
          haptics.select();
          onBack();
        }}
        hitSlop={4}
        style={[styles.back, { backgroundColor: dark ? '#1F1F1F' : butter ? 'rgba(255,255,255,0.6)' : color.fill }]}
        accessibilityRole="button"
        accessibilityLabel="Back"
        testID="ob-back">
        <Svg width={22} height={22} viewBox="0 0 22 22">
          <Path d="M13.5 4 6.5 11l7 7" stroke={dark ? '#fff' : '#000'} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      <View style={styles.chapters} accessible accessibilityRole="progressbar" accessibilityLabel={`${CHAPTERS[chapter]}, part ${chapter + 1} of 4`}>
        <View style={styles.labels}>
          <Text maxFontSizeMultiplier={1.2} style={[type.caption, styles.bold, { color: dark ? color.paper : color.ink }]}>
            {CHAPTERS[chapter]}
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={[type.caption, { color: dark ? '#8F8A80' : color.ink3 }]}>{`${chapter + 1} of 4`}</Text>
        </View>
        <View style={styles.bars}>
          {CHAPTERS.map((name, i) => (
            <View key={name} style={[styles.bar, { backgroundColor: dark ? 'rgba(255,255,255,0.18)' : butter ? 'rgba(92,71,0,0.16)' : color.fill }]}>
              <Fill index={i} filled={filled} tint={dark ? color.butter : color.ink} />
            </View>
          ))}
        </View>
      </View>
      {/* Always this wide, so the bars don't move when Skip appears. */}
      <View style={styles.skipSpot}>
        {onSkip && (
          <Pressable onPress={onSkip} hitSlop={12} accessibilityRole="button" testID="ob-skip">
            <Text maxFontSizeMultiplier={1.2} style={[type.callout, styles.skip, butter && { color: color.butterInk }]}>
              {skipLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Fill({ index, filled, tint }: { index: number; filled: SharedValue<number>; tint: string }) {
  const style = useAnimatedStyle(() => ({ width: `${Math.min(1, Math.max(0, filled.get() - index)) * 100}%` }));
  return <Animated.View style={[styles.fill, { backgroundColor: tint }, style]} />;
}

export function Title({ children, sub }: { children: string; sub?: string }) {
  const compact = useCompact();
  return (
    <View style={[styles.title, compact && styles.titleTight]}>
      <RiseText style={[type.xl, styles.head, compact && smallHead]}>{children}</RiseText>
      {!!sub && <Text style={[type.body, { color: color.ink2 }]}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chapters: { flex: 1 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, height: 14, alignItems: 'center' },
  bold: { fontWeight: '700' },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  skipSpot: { width: 40, alignItems: 'flex-end' },
  skip: { fontWeight: '600', color: color.ink2 },
  title: { gap: 10, marginTop: 22 },
  head: { lineHeight: 40 },
  titleTight: { gap: 6, marginTop: 8 },
});
