/**
 * 21 and 22: the kitchen deal, built from their answers. Hold the button for a second and the stamp lands;
 * letting go early empties the ring. With VoiceOver a double-tap is enough.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { longDate } from '../../../lib/firstWeek';
import { showTime } from '../../../lib/showTime';
import { color, type } from '../../../theme/brio';
import { Button, Screen, Stamp } from '../../brio';
import { useCompact } from '../../brio/compact';
import { HoldButton } from '../../brio/HoldButton';
import { useStampFeel } from '../../brio/stamp/useStampFeel';
import { Text } from '../../Text';
import { TopBar } from '../kit';
import { RiseText } from '../motion';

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
  // The same hold, shake, landing and sound as the finish screen: one shared feel.
  const { hold, shake, jolt, landed } = useStampFeel();
  const rows: [string, string][] = [
    ['Starts', longDate(today)],
    ['Dinner at', showTime(dinner)],
    ['Cooking for', String(people)],
  ];
  return (
    <Animated.View style={[{ flex: 1 }, jolt]}>
    <Screen
      tone="butter"
      header={<TopBar chapter={3} fraction={signedAt ? 0.55 : 0.3} butter onBack={onBack} />}
      footer={
        signedAt ? (
          <View>
            <Text style={[type.l, styles.seeYou, compact && { marginBottom: 14 }]} accessibilityRole="header">
              Deal. See you tonight.
            </Text>
            <Button label="Continue" onPress={onContinue} testID="deal-continue" />
          </View>
        ) : (
          <View style={styles.center}>
            <Text style={[styles.promise, compact && { marginBottom: 10 }]}>A promise to yourself, not to us. Change it anytime.</Text>
            <HoldButton progress={hold} onDone={onSign} label="Stamp your deal" done="Deal stamped" testID="deal-hold" />
            <Text style={styles.holdLabel}>Hold to stamp it</Text>
          </View>
        )
      }>
      <Animated.View style={[styles.ticket, compact && styles.ticketTight, shake]}>
        <Text style={styles.kicker} numberOfLines={1}>
          {name ? `${name}’s kitchen deal` : 'Your kitchen deal'}
        </Text>
        <RiseText delay={150} style={[type.xl, styles.promiseBig, compact && styles.promiseSmall]}>{`I’ll cook ${nights} of the recipes I save, every week.`}</RiseText>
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
              <Stamp press={justNow} onImpact={landed} size={compact ? 140 : 180} seed={`deal-${name}`} day={String(on.getDate())} month={MONTHS[on.getMonth()]} ring={name ? `deal · ${name.toLowerCase()}` : 'deal'} label="Deal stamped" />
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.circle} />
            </View>
          )}
        </View>
      </Animated.View>
    </Screen>
    </Animated.View>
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
  holdLabel: { ...type.button, fontSize: 17, lineHeight: 22, color: color.ink, marginTop: 10 },
});
