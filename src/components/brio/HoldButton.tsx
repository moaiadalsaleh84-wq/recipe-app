/**
 * Hold for 1.2 seconds and the stamp lands; letting go early empties the ring. With VoiceOver a double-tap is enough.
 * While held it buzzes with rapid Heavy pulses that come faster the longer you hold (`progress`, 0 to 1, is shared so the
 * screen can shake with it). The stamp's slam on landing is played by the stamp itself.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Path } from 'react-native-svg';
import { haptics } from '../../lib/haptics';
import { color } from '../../theme/brio';

const HOLD = 1200;
const RING = 2 * Math.PI * 52;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function HoldButton({ onDone, label, done: said, progress, testID }: { onDone: () => void; label: string; /** Read out when it lands. */ done: string; /** How full the ring is, for the screen to shake with. */ progress?: SharedValue<number>; testID?: string }) {
  const own = useSharedValue(0);
  const fill = progress ?? own;
  const done = useRef(false);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    // A browser always answers yes, which would let one click stamp it.
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  const buzz = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopBuzz = () => {
    if (buzz.current) clearTimeout(buzz.current);
    buzz.current = null;
  };
  useEffect(() => stopBuzz, []);
  const sign = () => {
    if (done.current) return;
    done.current = true;
    stopBuzz();
    AccessibilityInfo.announceForAccessibility(said);
    // The shake stops the moment it lands.
    fill.set(0);
    onDone();
  };
  const startBuzz = () => {
    stopBuzz();
    // Every pulse comes sooner than the last: 150 ms apart at first, 40 ms by the end.
    let n = 0;
    const next = () => {
      // Heavy and Rigid in turn: two different knocks feel harder than one repeated.
      haptics.build(n++ % 2 === 1);
      const p = Math.min(1, Math.max(0, fill.get()));
      buzz.current = setTimeout(next, 150 - 110 * p);
    };
    next();
  };
  const press = () => {
    if (!done.current) startBuzz();
    fill.set(
      withTiming(1, { duration: HOLD * (1 - fill.get()), easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(sign);
      }),
    );
  };
  const release = () => {
    stopBuzz();
    if (!done.current) fill.set(withTiming(0, { duration: 350, easing: Easing.out(Easing.cubic) }));
  };
  // The round cap would show as a dot on an empty ring.
  const ring = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - fill.get()), strokeOpacity: fill.get() > 0.001 ? 1 : 0 }));
  return (
    <Pressable
      onPressIn={press}
      onPressOut={release}
      onPress={reader ? sign : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Double tap to stamp"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={sign}
      style={styles.hold}
      testID={testID}>
      {/* Turned so the ring starts at the top. */}
      <Svg width={112} height={112} viewBox="0 0 112 112" style={styles.ring}>
        <Circle cx={56} cy={56} r={52} fill="none" stroke="rgba(92,71,0,0.18)" strokeWidth={6} />
        <AnimatedCircle cx={56} cy={56} r={52} fill="none" stroke={color.ink} strokeWidth={6} strokeLinecap="round" strokeDasharray={RING} animatedProps={ring} />
      </Svg>
      <View style={styles.knob}>
        <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={color.butter} strokeWidth={2} strokeLinejoin="round">
          <Path d="M9 3h6v5.5l3 2V13H6v-2.5l3-2V3ZM4 16h16v3H4z" />
        </Svg>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hold: { width: 112, height: 112 },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  knob: { position: 'absolute', left: 12, top: 12, width: 88, height: 88, borderRadius: 44, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 12px 22px -10px rgba(0,0,0,0.6)' },
});
