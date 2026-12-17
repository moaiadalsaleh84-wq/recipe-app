/**
 * Full-screen celebrations for the big moments: the streak grows, you level up, you earn a badge.
 * A light, blurred backdrop fades in (no grey dim); the card grows from 90% with a happy bounce; the fox drops onto
 * the card's top edge with an overshoot; one confetti burst (kept above the tab bar); the number
 * rolls up; the celebration chime (Settings → Sounds) and a success haptic, once.
 * Reduce Motion: plain fades, no confetti, no bounce.
 *
 * Several at once (first dish: streak, badge, level) queue and show one after another. They wait
 * while you're in Cook Mode, onboarding, the paywall or a sheet, and show once you're back.
 */
import { BlurView } from 'expo-blur';
import { useSegments } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { EASE_OUT, springs } from '../motion';
import { haptics } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { alpha, radii, roles, typography, useTheme } from '../theme';
import { ConfettiBurst } from './ConfettiBurst';
import { Icon, type IconName } from './Icon';
import { Medallion } from './Medallion';
import { MascotPerch, type MascotPose } from './mascot/Fox';
import { useTabBarHeight } from '../navigation/tabs';
import { Text } from './Text';
import { CountUp } from './RollingNumber';
import { Button } from './ui/Button';

export type CelebrationInfo = {
  kind: 'streak' | 'level' | 'badge';
  /** "2 day streak!", "Level 3!", "New badge!" */
  title: string;
  /** One friendly line under the title. */
  message: string;
  icon: IconName;
  /** The circle's color. */
  color: string;
  /** The badge's id: shown as the badge itself, popping in. */
  badgeId?: string;
  /** The streak: shown big on odometer wheels. */
  number?: number;
  /** A second piece of news on the same card (a badge that also brought a new level). */
  also?: string;
};

const CelebrationContext = createContext<(c: CelebrationInfo) => void>(() => {});

/** `const celebrate = useCelebrate(); celebrate({ kind: 'badge', … })` */
export const useCelebrate = () => useContext(CelebrationContext);

const CelebratingContext = createContext(false);
/** True while a celebration is waiting or showing (a screen can skip its own, so there's only one). */
export const useCelebrating = () => useContext(CelebratingContext);

/** Screens where a celebration may appear right away (everything else: it waits). */
const SHOW_ON = new Set(['(tabs)', 'progress', 'recipe', 'cookbook']);

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<(CelebrationInfo & { id: number })[]>([]);
  const seq = useRef(0);
  const segments = useSegments();
  const canShow = SHOW_ON.has(segments[0] ?? '(tabs)');

  const celebrate = useCallback((c: CelebrationInfo) => {
    seq.current += 1;
    const id = seq.current;
    setQueue((q) => [...q, { ...c, id }]);
  }, []);
  const done = useCallback((id: number) => setQueue((q) => q.filter((c) => c.id !== id)), []);

  const current = canShow ? queue[0] : undefined;
  return (
    <CelebrationContext.Provider value={celebrate}>
      <CelebratingContext.Provider value={queue.length > 0}>
        {children}
        {current && <CelebrationView key={current.id} info={current} overTabs={(segments[0] ?? '(tabs)') === '(tabs)'} onDone={() => done(current.id)} />}
      </CelebratingContext.Provider>
    </CelebrationContext.Provider>
  );
}

/** The fox's pose for each kind of news. */
const POSE: Record<CelebrationInfo['kind'], MascotPose> = { streak: 'celebration', level: 'champion', badge: 'fistpump' };

function CelebrationView({ info, onDone, overTabs }: { info: CelebrationInfo; onDone: () => void; overTabs: boolean }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const tabBar = useTabBarHeight();
  const fade = useSharedValue(0);
  const grow = useSharedValue(reduceMotion ? 1 : 0.9);

  useEffect(() => {
    // The chime and the haptic land with the card (a badge plays its own haptic as it pops in).
    if (!info.badgeId) haptics.success();
    playSound('celebrate');
    fade.set(withTiming(1, { duration: reduceMotion ? 180 : 220, easing: EASE_OUT }));
    if (!reduceMotion) grow.set(withDelay(40, withSpring(1, springs.bouncy)));
  }, [fade, grow, reduceMotion, info.badgeId]);

  const card = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ scale: grow.get() }] }));

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, styles.backdrop]} accessibilityViewIsModal>
      {/* A light, soft blur over the page, never a grey dim, so the confetti stays bright (static blur; only its opacity animates). */}
      <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(roles.bg, 0.8) }]} />
      {/* Tap anywhere outside the card to close it. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Close" testID="celebration-outside" />
      {/* Confetti falls over the page but stops above the tab bar. */}
      {!reduceMotion && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: overTabs ? tabBar : 0, overflow: 'hidden' }]}>
          <ConfettiBurst count={48} />
        </View>
      )}
      <Animated.View style={[styles.card, { width: Math.min(340, width - 48), backgroundColor: roles.brand }, card]} accessibilityRole="alert" accessibilityLiveRegion="assertive" testID={`celebration-${info.kind}`}>
        {/* The fox lands on the card's top edge (feet on the border, never floating). */}
        <MascotPerch side="top" center pose={POSE[info.kind]} size={96} entrance="drop" delay={140} mood="lively" />
        {info.badgeId ? (
          <View style={styles.medal}>
            <Medallion icon={info.icon} id={info.badgeId} size={104} unlock delay={260} />
          </View>
        ) : (
        /* A level: a white circle with an orange crown. The rest: their color with a white icon. */
        <View style={[styles.circle, { backgroundColor: info.color, borderBottomColor: darker(info.color) }, info.kind === 'level' && styles.levelCircle]}>
          {info.number != null ? <CountUp to={info.number} from={Math.max(0, info.number - 1)} delay={350} style={styles.big} /> : <Icon name={info.icon} size={52} color={info.kind === 'level' ? roles.brand : roles.onBrand} weight="bold" />}
        </View>
        )}
        <Text style={[t.type.display, styles.center, { color: roles.onBrand }]} accessibilityRole="header">
          {info.title}
        </Text>
        <Text style={[t.type.headline, styles.center, { color: roles.onBrand }]}>{info.message}</Text>
        {info.also ? <Text style={[t.type.headline, styles.center, { color: roles.onBrand }]}>{info.also}</Text> : null}
        <Button kind="secondary" label="Continue" onPress={onDone} style={{ alignSelf: 'stretch', marginTop: 8 }} testID="celebration-continue" />
      </Animated.View>
    </Animated.View>
  );
}

/** The slightly darker edge under a celebration's circle. */
const darker = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.82).toString(16).padStart(2, '0')).join('')}`;

const styles = StyleSheet.create({
  backdrop: { alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  card: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 20, borderRadius: radii.card, borderCurve: 'continuous' },
  circle: { width: 112, height: 112, borderRadius: radii.full, borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  // A pale ring, so an orange badge stands out on the orange card.
  medal: { width: 124, height: 128, borderRadius: radii.full, backgroundColor: roles.foxCircle, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  levelCircle: { borderWidth: 1, borderBottomWidth: 1, borderColor: roles.hairline, borderBottomColor: roles.hairline },
  big: { ...typography.display, color: roles.onBrand },
  center: { textAlign: 'center' },
});
