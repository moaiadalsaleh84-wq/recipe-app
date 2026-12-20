/**
 * 21 and 22: the kitchen deal, built from their answers. Hold the button for a second and the stamp lands;
 * letting go early empties the ring. With VoiceOver a double-tap is enough.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { longDate, nextMonday } from '../../../lib/firstWeek';
import { color, type } from '../../../theme/brio';
import { Button, Screen, Stamp } from '../../brio';
import { useCompact } from '../../brio/compact';
import { Text } from '../../Text';
import { TopBar } from '../kit';

const HOLD = 1000;
const RING = 2 * Math.PI * 52;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

type Props = {
  name: string;
  nights: number;
  dinner: string;
  people: number;
  /** When it was stamped, if it already was. */
  signedAt?: string;
  onSign: () => void;
  onBack: () => void;
  onContinue: () => void;
};

export function Deal({ name, nights, dinner, people, signedAt, onSign, onBack, onContinue }: Props) {
  // Pressed in front of them only the first time; coming back it is simply there.
  const [justNow] = useState(!signedAt);
  const [today] = useState(() => new Date());
  const on = signedAt ? new Date(signedAt) : today;
  const compact = useCompact();
  const rows: [string, string][] = [
    ['Starts', longDate(nextMonday(on))],
    ['Dinner at', dinner],
    ['Cooking for', String(people)],
  ];
  return (
    <Screen
      tone="butter"
      header={<TopBar chapter={3} fraction={signedAt ? 0.55 : 0.3} butter onBack={onBack} />}
      footer={
        signedAt ? (
          <View>
            <Text style={[type.l, styles.seeYou, compact && { marginBottom: 14 }]} accessibilityRole="header">
              Deal. See you Monday.
            </Text>
            <Button label="Continue" onPress={onContinue} testID="deal-continue" />
          </View>
        ) : (
          <View style={styles.center}>
            <Text style={[styles.promise, compact && { marginBottom: 10 }]}>A promise to yourself, not to us. Change it anytime.</Text>
            <HoldButton onDone={onSign} />
            <Text style={styles.holdLabel}>Hold to stamp it</Text>
          </View>
        )
      }>
      <View style={[styles.ticket, compact && styles.ticketTight]}>
        <Text style={styles.kicker} numberOfLines={1}>
          {name ? `${name}’s kitchen deal` : 'Your kitchen deal'}
        </Text>
        <Text style={[type.xl, styles.promiseBig, compact && styles.promiseSmall]} accessibilityRole="header">
          {`I’ll cook ${nights} of the recipes I save, every week.`}
        </Text>
        <View style={[styles.tear, compact && styles.tearTight]}>
          <Svg width="100%" height={2}>
            <Line x1="0" y1="1" x2="100%" y2="1" stroke="rgba(92,71,0,0.22)" strokeWidth={2} strokeDasharray="6 5" />
          </Svg>
          <View style={[styles.notch, { left: -34 }]} />
          <View style={[styles.notch, { right: -34 }]} />
        </View>
        {rows.map(([label, value], i) => (
          <View key={label} style={[styles.row, i > 0 && styles.line]} accessible>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
        <View style={[styles.spot, compact && styles.spotTight]}>
          {signedAt ? (
            <View style={styles.stamp}>
              <Stamp press={justNow} size={compact ? 140 : 180} seed={`deal-${name}`} day={String(on.getDate())} month={MONTHS[on.getMonth()]} ring={name ? `deal · ${name.toLowerCase()}` : 'deal'} label="Deal stamped" />
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.circle} />
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

function HoldButton({ onDone }: { onDone: () => void }) {
  const fill = useSharedValue(0);
  const done = useRef(false);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    // A browser always answers yes, which would let one click stamp it.
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  const sign = () => {
    if (done.current) return;
    done.current = true;
    AccessibilityInfo.announceForAccessibility('Deal stamped');
    onDone();
  };
  // No haptic here: the stamp's thump is the only one.
  const press = () => {
    fill.set(
      withTiming(1, { duration: HOLD * (1 - fill.get()), easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(sign);
      }),
    );
  };
  const release = () => {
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
      accessibilityLabel="Stamp your deal"
      accessibilityHint="Double tap to stamp"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={sign}
      style={styles.hold}
      testID="deal-hold">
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
  center: { alignItems: 'center' },
  ticketTight: { marginTop: 8, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14 },
  promiseSmall: { fontSize: 26, lineHeight: 29 },
  tearTight: { marginTop: 14, marginBottom: 10 },
  spotTight: { height: 96 },
  ticket: { marginTop: 22, marginHorizontal: 4, backgroundColor: '#FFFDF6', borderRadius: 26, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 20, boxShadow: '0px 24px 40px -18px rgba(90,60,0,0.55), 0px 0px 0px 1px rgba(92,71,0,0.08)' },
  kicker: { ...type.footnote, fontWeight: '700', letterSpacing: 0.8, color: color.butterInk, textTransform: 'uppercase' },
  promiseBig: { fontSize: 34, lineHeight: 36, marginTop: 8 },
  tear: { height: 2, marginTop: 22, marginBottom: 20 },
  notch: { position: 'absolute', top: -11, width: 24, height: 24, borderRadius: 12, backgroundColor: color.butter },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 34 },
  line: { borderTopWidth: 1, borderTopColor: 'rgba(92,71,0,0.1)' },
  label: { fontSize: 15, lineHeight: 20, color: color.butterInk },
  value: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: color.ink },
  spot: { height: 130, marginTop: 10 },
  empty: { flex: 1, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(92,71,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  circle: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(92,71,0,0.25)' },
  stamp: { position: 'absolute', alignSelf: 'center', top: -30, transform: [{ rotate: '-9deg' }] },
  seeYou: { textAlign: 'center', marginBottom: 34 },
  promise: { ...type.footnote, color: color.butterInk, textAlign: 'center', marginBottom: 18 },
  hold: { width: 112, height: 112 },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  knob: { position: 'absolute', left: 12, top: 12, width: 88, height: 88, borderRadius: 44, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 12px 22px -10px rgba(0,0,0,0.6)' },
  holdLabel: { ...type.button, fontSize: 17, lineHeight: 22, color: color.ink, marginTop: 10 },
});
