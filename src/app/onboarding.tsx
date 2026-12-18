/**
 * First launch, five screens in about a minute:
 *   Welcome → Name → What matters to you → Who's eating + diet → tonight's pick (worked out while three checks tick)
 *   → that recipe. (Reminders: Home asks after your first dinner. The fox's name: Settings.)
 *
 * Every answer is saved as it's given, and the current step is saved too, so closing the app mid-way
 * resumes on the same step.
 */
import { IconButton } from '../components/ui/IconButton';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar, useBottomBar } from '../components/BottomBar';
import { Chip } from '../components/ui/Chip';
import { OptionRow } from '../components/ui/OptionRow';
import { PressableScale } from '../components/ui/PressableScale';
import { CardStack } from '../components/ui/CardStack';
import { Icon } from '../components/Icon';
import { isImported } from '../components/ImportCredit';
import { Text } from '../components/Text';
import { dietOptions, goalOptions, householdOptions, type Goal } from '../data/onboarding';
import { track } from '../lib/analytics';
import { haptics } from '../lib/haptics';
import { rankPicks, type Pick } from '../lib/onboardingPicks';
import { nb, noWidow, duration as cookTime } from '../lib/text';
import { duration, EASE_OUT, fadeInReduced, reducedFade, springs, uiEase } from '../motion';
import { useStore } from '../state/store';
import { box, noWidows, radii, roles, typography, useTheme } from '../theme';
import { PhotoFrame } from '../components/PhotoFrame';
import { Fox, Mascot } from '../components/mascot/Fox';
import { Wordmark } from '../components/Wordmark';
import { Button } from '../components/ui/Button';

const SCREENS = ['welcome', 'name', 'goal', 'household', 'building', 'pick'] as const;
type Screen = (typeof SCREENS)[number];
/** How far along each screen is, for the line at the top (0 = no line). */
const PROGRESS: Record<Screen, number> = { welcome: 0, name: 1 / 4, goal: 2 / 4, household: 3 / 4, building: 0, pick: 1 };

/** Where the current step is kept, so a closed app resumes on it. */
const STEP_KEY = 'pantry-pop-onboarding-step-v3';
/** When the dinner reminder would come, if you say yes to it later (Home asks, Settings changes it). */
const REMINDER_TIME = '17:00';

/** Space between the progress row and each step's title. */
const TITLE_GAP = 24;

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile, completeOnboarding, allRecipes } = useStore();

  const [screen, setScreen] = useState<Screen | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [history, setHistory] = useState<Screen[]>([]);
  // Forward slides the next step in from the right; back slides the previous one in from the left.
  const [backwards, setBackwards] = useState(false);
  const reduceMotion = useReducedMotion();

  // Resume where the person left off.
  useEffect(() => {
    AsyncStorage.getItem(STEP_KEY)
      .then((v) => setScreen(SCREENS.includes(v as Screen) ? (v as Screen) : 'welcome'))
      .catch(() => setScreen('welcome'));
  }, []);
  useEffect(() => {
    if (!screen) return;
    AsyncStorage.setItem(STEP_KEY, screen).catch(() => {});
    track('onboarding_step_viewed', { step: screen });
  }, [screen]);

  const go = (to: Screen) => {
    if (!screen) return;
    track('onboarding_step_completed', { step: screen });
    setHistory((h) => [...h, screen]);
    setBackwards(false);
    setScreen(to);
  };
  const next = () => {
    if (!screen) return;
    go(SCREENS[SCREENS.indexOf(screen) + 1]);
  };
  const back = () => {
    if (!screen) return;
    const prev = history[history.length - 1] ?? SCREENS[Math.max(0, SCREENS.indexOf(screen) - 1)];
    setHistory((h) => h.slice(0, -1));
    setBackwards(true);
    // Never back into the "building" moment: straight to the step before it.
    setScreen(prev === 'building' ? 'household' : prev);
  };

  const name = profile.name.trim().split(/\s+/)[0] ?? '';
  const servings = profile.household ?? 2;

  // Imported recipes (and their pictures and credits) are never used in onboarding.
  const computePicks = () => rankPicks({ recipes: allRecipes.filter((r) => !isImported(r)), pantry: [], diets: profile.diets, goal: profile.goals });

  const finish = (recipeId: string | undefined) => {
    track('onboarding_step_completed', { step: 'pick' });
    // The reminder stays off: Home offers it after your first dinner.
    if (!profile.dinnerTime) setProfile({ dinnerTime: REMINDER_TIME, reminder: { ...profile.reminder, enabled: profile.reminder?.enabled ?? false, time: REMINDER_TIME } });
    completeOnboarding();
    void AsyncStorage.removeItem(STEP_KEY).catch(() => {});
    haptics.success();
    router.replace({ pathname: '/paywall', params: { source: 'onboarding', ...(recipeId ? { then: recipeId } : {}) } });
  };

  if (!screen) return <View style={{ flex: 1, backgroundColor: roles.bg }} />;

  const progress = PROGRESS[screen];

  let body: ReactNode;
  switch (screen) {
    case 'welcome':
      body = <Welcome onStart={next} />;
      break;
    case 'name':
      body = <NameStep value={profile.name} onChange={(v) => setProfile({ name: v })} onDone={next} />;
      break;
    case 'goal':
      body = <GoalStep name={name} selected={profile.goals} onChange={(goals) => setProfile({ goals })} onDone={next} />;
      break;
    case 'household':
      body = (
        <TableStep
          size={servings}
          onSize={(household) => setProfile({ household })}
          diets={profile.diets}
          onDiets={(diets) => setProfile({ diets })}
          onDone={() => {
            // Kept even if you never touched it: 2 is already picked.
            setProfile({ household: servings });
            next();
          }}
        />
      );
      break;
    case 'building':
      body = <Building servings={servings} onCompute={() => setPicks(computePicks())} onDone={() => go('pick')} />;
      break;
    case 'pick':
      body = <FirstPick name={name} servings={servings} picks={picks ?? computePicks()} onCook={(id) => finish(id)} />;
      break;
  }

  // The pick takes over from the checks on the same screen: its photo and title do the arriving.
  const entering = screen === 'welcome' || (screen === 'pick' && !backwards) ? undefined : reduceMotion ? fadeInReduced() : screen === 'building' ? FadeIn.duration(duration.base) : uiEase((backwards ? SlideInLeft : SlideInRight).duration(duration.base));
  return (
    <View style={{ flex: 1, backgroundColor: roles.bg }}>
      {progress > 0 && (
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="back" label={screen === 'name' ? 'Back to the start' : 'Previous question'} onPress={back} />
          <ProgressLine value={progress} />
          {/* As wide as the back button, so the line sits in the middle. */}
          <View style={styles.headerEnd} />
        </View>
      )}
      <Animated.View key={screen} entering={entering} style={{ flex: 1 }}>
        {body}
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

/** The thin line at the top: it grows as you go. */
function ProgressLine({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(Math.max(0, value - 1 / 4));
  useEffect(() => {
    p.set(reduce ? value : withTiming(value, { duration: 320, easing: EASE_OUT }));
  }, [value, reduce, p]);
  const fill = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  const step = Math.round(value * 4);
  return (
    <View style={styles.line} accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of 4`} accessibilityValue={{ min: 0, max: 4, now: step }} testID="ob-progress">
      <Animated.View style={[styles.lineFill, fill]} />
    </View>
  );
}

/**
 * Title block at the same place on every step (24pt under the progress row), a scrolling body, and
 * an optional bottom bar that sits under the scroll view, so nothing can hide behind it.
 */
function Step({ title, subtitle, children, footer, contentStyle }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  const bar = useBottomBar();
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[{ paddingTop: TITLE_GAP, paddingHorizontal: 20, paddingBottom: footer ? bar.space : insets.bottom + 32 }, contentStyle]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, noWidows.style]} {...noWidows.props} accessibilityRole="header">
          {noWidow(title)}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <View style={{ marginTop: 24 }}>{children}</View>
      </ScrollView>
      {footer ? (
        // A line above the button: when the options scroll, they slide under it cleanly instead of
        // looking cut off.
        <BottomBar bar={bar} direction="column">
          {footer}
        </BottomBar>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Welcome                                                           */
/* ------------------------------------------------------------------ */

/** The fox waving hello, the promise and one button. ("I already have an account" waits until accounts exist: the owner's call.) */
function Welcome({ onStart }: { onStart: () => void }) {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const bar = useBottomBar();
  // Smaller on short phones, so everything fits without scrolling.
  const foxSize = Math.round(Math.min(280, height * 0.3));
  const arrive = useSharedValue(0);
  useEffect(() => {
    arrive.set(reduce ? withTiming(1, reducedFade) : withSpring(1, WAVE_IN));
  }, [reduce, arrive]);
  const fox = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, arrive.get() * 2)), transform: [{ scale: reduce ? 1 : 0.9 + 0.1 * arrive.get() }] }));
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.welcome, { paddingBottom: bar.height }]}>
        <Wordmark size={44} style={{ marginBottom: 20 }} />
        <Animated.View style={fox}>
          <Mascot pose="hello" size={foxSize} popIn={false} shadow testID="welcome-fox" />
        </Animated.View>
        <Text style={[t.type.display, styles.centered, { color: t.c.ink, marginTop: 32 }]} accessibilityRole="header">
          Dinner, sorted.
        </Text>
        <Text style={[t.type.callout, styles.centered, { color: t.c.ink2, marginTop: 12, maxWidth: 300 }, t.noWidows.style]} {...t.noWidows.props}>
          Save recipes from TikTok, plan your week and cook step by step.
        </Text>
      </View>
      <BottomBar bar={bar} flat>
        <Button label="Get started" onPress={onStart} style={{ flex: 1 }} testID="ob-start" />
      </BottomBar>
    </View>
  );
}
/** The fox arriving on Welcome. */
const WAVE_IN = { duration: 500, dampingRatio: 0.6 };

/* ------------------------------------------------------------------ */
/* 2. Name                                                              */
/* ------------------------------------------------------------------ */

function NameStep({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: () => void }) {
  const has = value.trim().length > 0;
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  // The keyboard opens by itself; asked again once the page has slid in, in case the slide swallowed it.
  useEffect(() => {
    const id = setTimeout(() => field.current?.focus(), duration.base + 50);
    return () => clearTimeout(id);
  }, []);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Step title="What should we call you?" subtitle="So your kitchen feels like yours." footer={<Button label={has ? 'Continue' : 'Skip'} kind={has ? 'primary' : 'secondary'} onPress={onDone} testID="ob-name-next" />}>
        <TextInput ref={field} maxFontSizeMultiplier={1.3}
          value={value}
          onChangeText={onChange}
          placeholder="Your first name"
          placeholderTextColor={roles.ink2}
          autoFocus
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
          onSubmitEditing={onDone}
          maxLength={30}
          accessibilityLabel="Your first name"
          style={styles.input}
          testID="ob-name"
        />
      </Step>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------------------------------------------ */
/* 3. What matters to you (several answers)                             */
/* ------------------------------------------------------------------ */

function GoalStep({ name, selected, onChange, onDone }: { name: string; selected: Goal[]; onChange: (g: Goal[]) => void; onDone: () => void }) {
  const toggle = (g: Goal) => onChange(selected.includes(g) ? selected.filter((x) => x !== g) : [...selected, g]);
  const any = selected.length > 0;
  return (
    <Step
      title={name ? `What matters to you, ${name}?` : 'What matters to you?'}
      subtitle="Pick as many as you like."
      footer={<Button label={any ? 'Continue' : 'Skip'} kind={any ? 'primary' : 'secondary'} onPress={onDone} testID="ob-goal-next" />}
    >
      <View style={{ gap: 12 }}>
        {goalOptions.map((g) => (
          <OptionRow key={g.id} multi label={g.label} icon={g.icon} selected={selected.includes(g.id)} onPress={() => toggle(g.id)} testID={`ob-goal-${g.id}`} />
        ))}
      </View>
    </Step>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Who's eating, and what they eat                                   */
/* ------------------------------------------------------------------ */

function TableStep({ size, onSize, diets, onDiets, onDone }: { size: number; onSize: (n: number) => void; diets: readonly string[]; onDiets: (d: string[]) => void; onDone: () => void }) {
  return (
    <Step title="Who’s eating?" subtitle="Recipes open sized for you." footer={<Button label="Continue" onPress={onDone} testID="ob-diet-next" />}>
      <View style={styles.tiles} accessibilityRole="radiogroup">
        {householdOptions.map((h) => (
          <SizeTile key={h.size} big={h.big} label={h.label} on={size === h.size} onPress={() => onSize(h.size)} />
        ))}
      </View>
      <Text style={styles.h2} accessibilityRole="header">
        Anything to keep in mind?
      </Text>
      <View style={styles.wrap}>
        {dietOptions.map((d) => (
          <Chip key={d} label={d} selected={diets.includes(d)} onPress={() => onDiets(diets.includes(d) ? diets.filter((x) => x !== d) : [...diets, d])} />
        ))}
      </View>
    </Step>
  );
}

/** One of the four numbers. Picked: ink, like a chip. */
function SizeTile({ big, label, on, onPress }: { big: string; label: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${label}, ${big}`} style={[styles.tile, on && styles.tileOn]} testID={`ob-size-${big}`}>
      <Text style={[typography.title2, { color: on ? roles.onBrand : roles.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {big}
      </Text>
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Tonight's pick: the checks, then the reveal                       */
/* ------------------------------------------------------------------ */

/** The three checks tick this far apart. */
const TICK_MS = 250;

function Building({ servings, onCompute, onDone }: { servings: number; onCompute: () => void; onDone: () => void }) {
  const [done, setDone] = useState(0);
  const lines = ['Matching what matters to you', `Sizing recipes for ${servings === 1 ? nb(1, 'person') : nb(servings, 'people')}`, 'Picking tonight’s dinner'];
  const finished = useRef(false);
  useEffect(() => {
    // The first pick is worked out here, while the lines tick off.
    onCompute();
    const timers = [1, 2, 3].map((n) => setTimeout(() => setDone(n), 200 + n * TICK_MS));
    timers.push(
      setTimeout(() => {
        if (finished.current) return;
        finished.current = true;
        onDone();
      }, 200 + 5 * TICK_MS),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32 }} accessibilityLiveRegion="polite">
      <Fox pose="reading" size={96} style={{ alignSelf: 'center', marginBottom: 16 }} />
      <Text style={[styles.title, { textAlign: 'center' }]}>Setting up your kitchen…</Text>
      <View style={{ gap: 16, marginTop: 32, alignSelf: 'center' }}>
        {lines.map((line, i) => (
          <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <CheckDot on={i < done} />
            <Text style={[typography.body, { color: i < done ? roles.ink : roles.ink2 }]}>{line}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The circle that turns green with a check. */
function CheckDot({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (on) p.set(reduce ? withTiming(1, reducedFade) : withSpring(1, springs.pop));
  }, [on, reduce, p]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get() * 2)), transform: [{ scale: reduce ? 1 : 0.4 + 0.6 * p.get() }] }));
  return (
    <View style={styles.dot}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dotFill, fill]}>
        <Icon name="check" size={14} color={roles.onBrand} weight="bold" />
      </Animated.View>
    </View>
  );
}

const MAX_SHUFFLES = 5;

/** One dish of the pile. `reveal` (0 to 1) grows the first one's photo from 92% and slides its name up 12pt. */
function DishCard({ pick, servings, top, photo, reveal }: { pick: Pick; servings: number; top: boolean; /** The photo's height. */ photo: number; reveal: SharedValue<number> }) {
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + 0.08 * reveal.get() }] }));
  const rise = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, reveal.get())), transform: [{ translateY: 12 * (1 - reveal.get()) }] }));
  const facts = [cookTime(pick.recipe.minutes), pick.recipe.difficulty, `For\u00A0${servings}`].filter(Boolean).join(' · ');
  return (
    <View testID={top ? 'ob-pick-card' : undefined} style={{ backgroundColor: roles.bg }}>
      <Animated.View style={grow}>
        <PhotoFrame recipe={pick.recipe} radius={radii.card} style={{ height: photo }} />
      </Animated.View>
      {/* Always room for a two-line name, so the page keeps its height from card to card. */}
      <Animated.View style={[styles.dishText, rise]}>
        <Text style={styles.title} numberOfLines={2} testID={top ? 'ob-pick-title' : undefined}>
          {pick.recipe.title}
        </Text>
        <Text style={styles.facts}>{facts}</Text>
      </Animated.View>
    </View>
  );
}

function FirstPick({ name, servings, picks, onCook }: { name: string; servings: number; picks: Pick[]; onCook: (id: string | undefined) => void }) {
  const reduce = useReducedMotion();
  const { height } = useWindowDimensions();
  const bar = useBottomBar();
  const [i, setI] = useState(0);
  const pool = picks.slice(0, MAX_SHUFFLES);
  const pick = pool[i % Math.max(1, pool.length)];
  const reveal = useSharedValue(0);
  useEffect(() => {
    reveal.set(reduce ? 1 : withSpring(1, REVEAL));
  }, [reduce, reveal]);
  const another = () => {
    haptics.select();
    setI((n) => n + 1);
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: TITLE_GAP, paddingHorizontal: 20, paddingBottom: bar.space }} showsVerticalScrollIndicator={false}>
        <Text style={styles.caption} accessibilityRole="header">
          {name ? `Tonight’s pick for ${name}` : 'Tonight’s pick'}
        </Text>
        {pick ? (
          <CardStack
            index={i}
            count={pool.length}
            peek={20}
            style={{ marginTop: 12 }}
            render={(k, top) => <DishCard pick={pool[k % pool.length]} servings={servings} top={top} photo={Math.round(Math.max(220, Math.min(460, height * 0.47)))} reveal={reveal} />}
          />
        ) : (
          <Text style={[styles.subtitle, { marginTop: 12 }]}>Add a few recipes and we’ll pick one for you every night.</Text>
        )}
      </ScrollView>
      <BottomBar bar={bar} direction="column">
        <Button label="Cook this tonight" haptic="medium" onPress={() => onCook(pick?.recipe.id)} testID="ob-cook" />
        {pool.length > 1 && <Button label="Show me another" kind="plain" size="small" onPress={another} haptic={null} testID="ob-another" />}
      </BottomBar>
    </View>
  );
}
/** The dish arriving. */
const REVEAL = { duration: 400, dampingRatio: 0.7 };

/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerEnd: { width: 44 },
  line: { flex: 1, height: 3, borderRadius: radii.full, backgroundColor: roles.empty, overflow: 'hidden' },
  lineFill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radii.full, backgroundColor: roles.ink },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  centered: { textAlign: 'center' },
  title: { ...typography.title1, color: roles.ink },
  subtitle: { ...typography.callout, color: roles.ink2, marginTop: 8 },
  caption: { ...typography.caption, color: roles.ink2 },
  h2: { ...typography.title2, color: roles.ink, marginTop: 40 },
  input: { ...box, ...typography.input, height: 56, borderRadius: radii.input, paddingHorizontal: 20, color: roles.ink },
  dot: { width: 26, height: 26, borderRadius: radii.full, borderWidth: 1.5, borderColor: roles.ink3 },
  dotFill: { margin: -1.5, borderRadius: radii.full, backgroundColor: roles.success, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { ...box, flex: 1, height: 72, borderRadius: radii.input, alignItems: 'center', justifyContent: 'center' },
  tileOn: { backgroundColor: roles.ink, borderColor: roles.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  dishText: { paddingTop: 16, minHeight: 16 + 34 * 2 + 8 + 18 },
  facts: { ...typography.footnote, color: roles.ink2, marginTop: 8 },
});
