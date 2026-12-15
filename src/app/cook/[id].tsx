import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { withProfiler } from '../../lib/devProfiler';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { CommonActions } from 'expo-router/react-navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text, useFontScale } from '../../components/Text';
import Animated, {
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  SlideInLeft,
  SlideInRight,
  SlideOutLeft,
  SlideOutRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  Easing,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar } from '../../components/BottomBar';
import { ConfettiBurst } from '../../components/ConfettiBurst';
import { EASE_CUBIC, EASE_OUT, celebrateIn, duration as motionDuration, fadeInReduced, fadeOutReduced, listLayout, springs } from '../../motion';
import { scheduleOnRN } from 'react-native-worklets';
import { mainIngredient, rollBonus } from '../../lib/bonus';
import { Icon, type IconName } from '../../components/Icon';
import { useToast } from '../../components/ui/Toast';
import { EmptyState } from '../../components/ui';
import type { Ingredient, Rating, Recipe } from '../../data/mock';
import { clock, findTimer, isReady, secondsLeft, type CookTimer } from '../../lib/cookTimers';
import { haptics } from '../../lib/haptics';
import { takePhoto } from '../../lib/photos';
import { playSound, playSuccess } from '../../lib/sounds';
import { duration, keepTogether } from '../../lib/text';
import { tipsForSteps } from '../../lib/chefTip';
import { servedTitle } from '../../lib/servedTitle';
import { ingredientsInStep, warnStepProblems } from '../../lib/steps';
import { durationLabel, findTimers } from '../../lib/timers';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { mergeSameIngredients } from '../../lib/groceries';
import { useStore } from '../../state/store';
import { useTimers } from '../../state/timers';
import { alpha, card as cardLook, night, pop, roles, useTheme, typography, radii } from '../../theme';
import { numberLine } from '../../theme/typography';
import { PhotoFrame } from '../../components/PhotoFrame';
import { Mascot } from '../../components/mascot/Fox';
import { FadeUp, FloatHeart, SelectPop } from '../../components/Feel';
import { CountUp, Divider, MonoLabel, PopIn, RoundButton, Segments, TextButton } from '../../components/night';
import { useStats } from '../../state/stats';
import { streakSticker } from '../../data/stickers';
import { BADGES } from '../../lib/progress';
import { PressableScale } from '../../components/ui/PressableScale';
import { Button } from '../../components/ui/Button';
import { Checkbox, CheckRow } from '../../components/ui/Checkbox';
import { clearGathered, setGathered, toggleGathered as toggleGatheredIn, useGathered } from '../../state/cookSession';
import { forgetFinish, handedFinish, handFinish, rememberFinish, type FinishEntry } from '../../state/finishReturn';

function CookMode() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; servings?: string; step?: string; finish?: string }>();
  const { getRecipe, profile } = useStore();
  const recipe = getRecipe(params.id);
  if (!recipe) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.colors.background }}>
        <EmptyState icon="fork" title="This recipe is gone" message="It may have been removed." action={{ label: 'Close', onPress: () => router.back() }} />
      </View>
    );
  }
  // Opened from the recipe page with its servings; from anywhere else (Home, You, a reminder), sized
  // for your household like the recipe page.
  return <CookSession key={recipe.id} recipe={recipe} servings={Number(params.servings) || profile.household || recipe.servings || 1} startStep={Number(params.step) || 0} finished={params.finish === '1' ? handedFinish(recipe.id)?.entry : undefined} />;
}


function CookSession({ recipe, servings, startStep = 0, finished }: { recipe: Recipe; servings: number; startStep?: number; /** Back from the camera: open on the last screen, for this dinner. */ finished?: FinishEntry }) {
  // The screen stays on while you cook. Leaving quickly can deactivate before activation finishes; that's harmless.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const store = useStore();
  const { units, logCooked, rateCooked, setCookedPhoto, fun, claimBonus } = store;

  // Opened from another recipe's timer pill: straight to that timer's step.
  const [page, setPage] = useState(() => (finished ? recipe.steps.length + 1 : Math.min(Math.max(0, startStep), recipe.steps.length))); // 0 = get ready, 1..n = steps, n+1 = finish
  // Kept for the whole cook: going back never resets what you've set out.
  // Shared with the "All ingredients" sheet (state/cookSession); cleared when Cook mode closes.
  const gathered = useGathered(recipe.id);
  useEffect(() => () => clearGathered(recipe.id), [recipe.id]);
  // Which way the last move went (the browser preview's slide; the phone reads `direction`).
  const [forward, setForward] = useState(true);
  // The cooking-history entry made when you finish, and your XP and level just before it.
  const [entry, setEntry] = useState<FinishEntry | null>(finished ?? null);
  // Timers live app-wide (src/state/timers.tsx): they keep going outside Cook Mode and ring when the app is closed.
  const { timers, now, support, start, pause, resume, reset, stop, addTime, clearIdle } = useTimers();
  // Closing Cook mode forgets paused and finished timers, so they never turn up in the next cook.
  useEffect(() => () => clearIdle(recipe.id), [recipe.id, clearIdle]);

  const steps = recipe.steps;
  const last = steps.length + 1;

  // In development: point out recipe text Cook Mode can't link to its ingredients.
  useEffect(() => {
    // Checked recipes list step ingredients by id, so the text-matching warnings don't apply.
    if (recipe && recipe.source !== 'pantry-pop') warnStepProblems(recipe.title, recipe.steps, recipe.ingredients);
  }, [recipe]);

  // Swipe the step card: left = next step, right = previous (as well as the buttons). Horizontal only,
  // so scrolling up and down still works. Calls go() through a ref, so it always sees this render's state.
  const swipeTo = useRef<(dir: 1 | -1) => void>(() => {});
  const onSwipe = useCallback((dir: 1 | -1) => swipeTo.current(dir), []);
  const reduceMotion = useReducedMotion();
  // The small "/ 03" stands on the same line as the big number.
  const fontScale = useFontScale();
  const { width: screenW } = useWindowDimensions();
  // Which way the steps move, read on the UI thread when the old one leaves and the new one arrives.
  const direction = useSharedValue<1 | -1>(1);

  // One source for XP, the streak and the challenge (cooked dinners, leftovers and freezes).
  const stats = useStats();

  const go = (p: number) => {
    const next = Math.max(0, Math.min(last, p));
    haptics.select();
    direction.set(next >= page ? 1 : -1);
    setForward(next >= page);
    // A finished timer doesn't follow you to the next step. Running ones keep counting.
    for (const tm of timers) if (tm.status === 'ringing' || tm.status === 'done') stop(tm.id);
    // Finishing logs the meal once: streak, XP and history update right away.
    if (next === last && !entry) {
      const before = { xpBefore: stats.xp, streakBefore: stats.streak, levelBefore: stats.level.level, badgesBefore: fun.badges };
      const date = logCooked(recipe.id, servings);
      // The one small surprise for finishing (see lib/bonus.ts): a tip, double XP, or a new sticker.
      const bonus = rollBonus(recipe, fun.stickers ?? [], Math.random(), Math.random());
      if (bonus.kind === 'lucky') claimBonus({ xp: bonus.xp });
      if (bonus.kind === 'sticker') claimBonus({ sticker: bonus.id });
      setEntry({ date, ...before, bonus });
    }
    setPage(next);
  };

  const startTimer = (label: string, seconds: number, slot: string) => {
    start({ label, slot, total: seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: page, stepText: shortStep(steps[page - 1] ?? '') });
    haptics.success();
    // Said once, the first time: where timers can and can't ring.
    if (support.reason) {
      AsyncStorage.getItem(NOTE_KEY)
        .then((seen) => {
          if (seen) return;
          AsyncStorage.setItem(NOTE_KEY, '1').catch(() => {});
          toast({ message: support.reason === 'expo-go' ? 'Keep the app open to hear timers' : 'Keep the page open to hear timers', icon: 'info', tone: 'info' });
        })
        .catch(() => {});
    }
  };

  // Opened from a link there is nothing to go back to, so land on the recipe instead.
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/recipe/[id]', params: { id: recipe.id } }));
  // Dinner's served only leads Home: take the recipe page out from under it now, while it's covered.
  // Removing it when you tap Done showed an empty white page for a moment.
  const navigation = useNavigation();
  const onFinish = page === last;
  useEffect(() => {
    if (!onFinish) return;
    const state = navigation.getState();
    const tabs = state?.routes.find((r) => r.name === '(tabs)');
    const cook = state?.routes[state.index];
    // Opened straight from a link there may be no tabs; with nothing in between there's nothing to remove.
    if (!state || !tabs || cook?.name !== 'cook/[id]' || state.routes.length < 3) return;
    navigation.dispatch(CommonActions.reset({ ...state, routes: [tabs, cook], index: 1 }));
  }, [onFinish, navigation]);
  const goHome = () => (router.canDismiss() ? router.dismissTo('/') : router.replace('/'));

  /** The tile's two lines: "Cooked rice" (sentence case, like the recipe) and "400 g". */
  const partsOf = (ing: Ingredient, total = false) => {
    const shown = amountFor(ing, servings, recipe.servings, units);
    const name = ingredientLabel(ing.name, shown);
    return { name: name.charAt(0).toUpperCase() + name.slice(1), qty: total && shown.text ? `${shown.text} total` : shown.text };
  };
  // The same ingredient listed twice (salt for the chicken, salt for the flour) is one thing to set
  // out: one tile with the total. The steps keep both lines.
  const gatherTiles = useMemo(() => mergeSameIngredients(recipe.ingredients), [recipe.ingredients]);
  // Set out: a soft tick. The last one: a small "ready" moment (a chime and a success buzz).
  const toggleGathered = (key: string) => toggleGatheredIn(recipe.id, key, gatherTiles.map((g) => g.key));
  const setOut = gatherTiles.filter((g) => gathered[g.key]).length;
  const allOut = setOut === gatherTiles.length;
  // Ingredient pills ticked off as they go in the pan (any step).
  const [used, setUsed] = useState<Record<string, boolean>>({});
  // "I've got everything": ticks every tile at once (or unticks them all again).
  const gatherAll = () => {
    setGathered(recipe.id, Object.fromEntries(gatherTiles.map((g) => [g.key, !allOut])));
    if (allOut) haptics.tap();
    else {
      haptics.success();
      playSound('celebrate');
    }
  };

  const onStep = page >= 1 && page <= steps.length;
  // Checked recipe text already gives °C and °F: shown exactly as written.
  const stepText = onStep ? (recipe.source === 'pantry-pop' ? steps[page - 1] : convertStepText(steps[page - 1], units)) : '';
  // Each step's text and its chef's tip: the recipe's own ("Tip: …"), or one general tip on the step
  // it's really about. Never the same one twice.
  const tips = useMemo(() => tipsForSteps(recipe.source === 'pantry-pop' ? steps : steps.map((s) => convertStepText(s, units)), mainIngredient(recipe)), [recipe, steps, units]);
  const { main, tip: chefTip } = onStep ? tips[page - 1] : { main: '', tip: null };
  // Checked recipe data lists each step's ingredients and timer itself (its step text has no amounts,
  // on purpose); older recipes find them in the step text.
  const meta = onStep ? recipe.stepMeta?.[page - 1] : undefined;
  const inStep = !onStep ? [] : meta ? meta.ingredientIds.map((id) => recipe.ingredients.find((i) => i.id === id)).filter((i): i is Ingredient => !!i) : ingredientsInStep(steps[page - 1], recipe.ingredients);
  // The oven, if the recipe uses one: Get ready offers to preheat it first, for as long as the
  // recipe says (one number everywhere).
  const preheat = useMemo(() => preheatOf(steps, units, recipe.stepMeta), [steps, units, recipe.stepMeta]);
  const baseTimers = !onStep ? [] : meta ? (meta.timerSeconds ? [{ label: durationLabel(meta.timerSeconds), seconds: meta.timerSeconds }] : []) : uniqueTimers(findTimers(stepText));
  // The step that turns the oven on doesn't get a second, different preheat timer: the one from
  // Get ready is the preheat (it floats here once started).
  const stepTimers = preheat && page === preheat.step && /preheat|oven/i.test(stepText) ? baseTimers.filter((x) => x.seconds !== preheat.seconds) : baseTimers;
  // Each timer has its own state: this recipe + this step + which timer of the step.
  const timerAt = (slot: number) => findTimer(timers, { recipeId: recipe.id, step: page, slot: String(slot), seconds: stepTimers[slot].seconds });
  // A step shows cards for its own timers only. This recipe's timers that are going (or ringing)
  // anywhere else float as small pills at the top ("Step 2 · 2:41"); tap one to go to its step.
  // Timers from other recipes don't show here.
  const elsewhere = onStep ? timers.filter((tm) => tm.recipeId === recipe.id && (tm.status === 'running' || tm.status === 'ringing') && !stepTimers.some((_, i) => timerAt(i)?.id === tm.id)) : [];

  useEffect(() => {
    swipeTo.current = (dir) => {
      if (onStep) go(page + dir);
    };
  });

  const preheatTimer = preheat ? timers.find((tm) => tm.recipeId === recipe.id && tm.label === PREHEAT_LABEL) : undefined;
  // How tall the pinned timer and the buttons are together: the step scrolls clear of both.
  const [dock, setDock] = useState(insets.bottom + 84);
  const timerCard = (tm: CookTimer | undefined, seconds: number, label: string, slot: number, first: boolean) => (
    <NightTimer
      key={`${page}-${slot}`}
      label={label}
      seconds={seconds}
      timer={tm}
      here
      step={page}
      now={now}
      first={first}
      onStart={() => startTimer(label, seconds, String(slot))}
      onPause={() => tm && pause(tm.id)}
      onResume={() => tm && resume(tm.id)}
      onReset={() => tm && reset(tm.id)}
      onAddMinute={() => tm && addTime(tm.id, 60)}
      onStop={() => {
        if (!tm) return;
        stop(tm.id);
        if (tm.status === 'ringing') haptics.success();
      }}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      {/* Cook mode is a light screen: a dark clock. The Finish page sets its own (light over its photo). */}
      {page !== last && <StatusBar style="dark" animated />}

      {page === last ? (
        <Finish
          recipe={recipe}
          servings={servings}
          entry={entry}
          onRate={(r) => entry && rateCooked(entry.date, r)}
          onPhoto={(uri) => entry && setCookedPhoto(entry.date, uri)}
          onDone={goHome}
        />
      ) : (
        <>
          {/* Header: close, where you are, all ingredients. Both sides are the same width, so the middle is centred. */}
          <View style={[ns.header, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
            <View style={ns.headerSide}>
              <RoundButton icon="close" label="Exit cook mode" onPress={close} size={40} />
            </View>
            <View style={ns.headerCenter} pointerEvents="none">
              {page === 0 ? (
                <View testID="gather-count" style={{ maxWidth: '100%' }}>
                  <MonoLabel numberOfLines={1}>{`${recipe.title} · Get ready`}</MonoLabel>
                </View>
              ) : (
                <Text style={[t.type.headline, { color: t.colors.secondaryLabel }]} numberOfLines={1} testID="cook-progress" accessibilityLabel={`${recipe.title}, step ${page} of ${steps.length}`}>
                  {recipe.title}
                </Text>
              )}
            </View>
            <View style={[ns.headerSide, { alignItems: 'flex-end' }]}>
              {page > 0 && <RoundButton icon="list" label="Show all ingredients" onPress={() => router.push({ pathname: '/cook-ingredients', params: { id: recipe.id, servings: String(servings) } })} size={40} />}
            </View>
          </View>

          {/* One segment per step, pink up to here; tap one to jump there. */}
          {page > 0 && (
            <View style={ns.segments} accessibilityLabel="Steps" accessibilityValue={{ min: 0, max: steps.length, now: page }} testID="step-progress">
              {steps.map((_, i) => (
                <PressableScale key={i} onPress={() => go(i + 1)} haptic={null} hitSlop={{ top: 12, bottom: 12 }} accessibilityLabel={`Go to step ${i + 1}${i + 1 < page ? ', done' : i + 1 === page ? ', current' : ''}`} style={{ flex: 1 }}>
                  <StepSegment on={i < page} />
                </PressableScale>
              ))}
            </View>
          )}

          {elsewhere.length > 0 && (
            <Animated.View entering={FadeIn.duration(motionDuration.base)} exiting={FadeOut.duration(120)} style={ns.timerPills} testID="timer-pills">
              {elsewhere.map((tm) => {
                const ringingHere = tm.status === 'ringing';
                const where = tm.label === PREHEAT_LABEL ? PREHEAT_LABEL : `Step ${tm.step}`;
                const time = ringingHere ? 'Time’s up' : clock(secondsLeft(tm, now));
                return (
                  <PressableScale
                    key={tm.id}
                    onPress={() => (tm.step === page ? undefined : go(tm.step))}
                    haptic="select"
                    accessibilityRole="button"
                    accessibilityLabel={`${where} timer, ${ringingHere ? 'time’s up' : `${time} left`}. Go to step ${tm.step}`}
                    style={[ns.skyPill, { backgroundColor: ringingHere ? night.tint : night.card }]}
                    testID="timer-pill"
                  >
                    <Text style={[ns.skyPillText, { color: ringingHere ? night.pink : night.sky, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>{`${where} · ${time}`}</Text>
                  </PressableScale>
                );
              })}
            </Animated.View>
          )}

          {/* The step number stays put and rolls; only the step under it slides. (A roll on top of the slide split the digits on iPhone.) */}
          {onStep && (
            <View style={ns.bigNumber} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <CountUp to={page} format={twoDigits} style={[ns.number, { color: night.pink }]} testID="step-number" />
              <Text style={[ns.numberOf, { color: t.colors.secondaryLabel, marginBottom: 13 * fontScale }]}>{`/ ${twoDigits(steps.length)}`}</Text>
            </View>
          )}

          <View style={{ flex: 1, overflow: 'hidden' }}>
            {/* A fresh page per step (key): the old one slides out, the new one in, and it always opens at
                the top. (Scrolling one page back to 0 didn't always stick on the iPhone.) */}
            {/* In their own box, so a leaving page never passes over the timer and the buttons. */}
            <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
            <LayoutAnimationConfig skipEntering skipExiting>
            <Animated.View key={page} style={[StyleSheet.absoluteFill, { backgroundColor: night.bg }]} entering={stepIn(forward, reduceMotion, direction, screenW)} exiting={stepOut(forward, reduceMotion, direction, screenW)}>
            <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={[ns.content, onStep && ns.stepContent, { paddingBottom: dock + FADE + 16 }]}>
              {page === 0 && (
                <View>
                  <Text style={[t.type.hero, { color: t.colors.label }]} accessibilityRole="header">
                    Before you start
                  </Text>
                  <View style={{ marginTop: 22 }}>
                    {preheat && (
                      <View>
                        <Divider />
                        <View style={ns.readyRow}>
                          <Checkbox checked={!!preheatTimer} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[t.type.item, { color: t.colors.label }]}>{`Preheat oven to\u00A0${preheat.temp}`}</Text>
                            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{`Takes about ${Math.round(preheat.seconds / 60)} min, so do it now`}</Text>
                          </View>
                          <PressableScale
                            onPress={() =>
                              preheatTimer
                                ? preheatTimer.status === 'running'
                                  ? pause(preheatTimer.id)
                                  : resume(preheatTimer.id)
                                : start({ label: PREHEAT_LABEL, slot: 'oven', total: preheat.seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: preheat.step, stepText: shortStep(steps[preheat.step - 1] ?? '') })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={preheatTimer ? `Oven timer, ${clock(secondsLeft(preheatTimer, now))} left` : `Start a ${Math.round(preheat.seconds / 60)} minute oven timer`}
                            style={[ns.skyPill, { backgroundColor: night.card }]}
                            testID="preheat-start"
                          >
                            <Text style={[ns.skyPillText, { color: night.sky }]}>{preheatTimer ? clock(secondsLeft(preheatTimer, now)) : `Start ${clock(preheat.seconds)}`}</Text>
                          </PressableScale>
                        </View>
                      </View>
                    )}
                    {gatherTiles.map(({ key, item, parts }) => {
                      const { name, qty } = partsOf(item, parts > 1);
                      const on = !!gathered[key];
                      return (
                        <View key={key}>
                          <Divider />
                          <CheckRow checked={on} title={name} right={qty || undefined} amountTop detail={item.note || undefined} onPress={() => toggleGathered(key)} haptic={null} accessibilityLabel={qty ? `${qty} ${name}` : name} />
                        </View>
                      );
                    })}
                  </View>
                  <TextButton label={allOut ? 'Untick all' : 'I’ve got everything'} onPress={gatherAll} style={{ marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 0 }} />
                </View>
              )}

              {onStep && (
                <View>
                  {/* Swipe the step: left = next, right = previous (as well as the buttons). */}
                  <SwipeStep onSwipe={onSwipe}>
                      <Text style={[t.type.step, t.noWidows.style, { color: t.colors.label }]} {...t.noWidows.props} testID="cook-step" accessibilityRole="header">
                        {keepTogether(main)}
                      </Text>
                  </SwipeStep>

                  {inStep.length > 0 && (
                    <View style={{ marginTop: 22 }} testID="in-step">
                      {inStep.map((ing) => {
                        const { name, qty } = partsOf(ing);
                        const on = !!used[ing.id];
                        return (
                          <View key={ing.id}>
                            <Divider />
                            {/* Tap one once it's in the pan: it dims (tap again to undo). */}
                            <PressableScale onPress={() => setUsed((u) => ({ ...u, [ing.id]: !u[ing.id] }))} haptic="select" accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}${on ? ', used' : ''}`} style={ns.inStepRow}>
                              <Text style={[t.type.item, { color: on ? t.colors.tertiaryLabel : t.colors.label, flex: 1 }]}>{name}</Text>
                              <Text style={[t.type.mono, { color: on ? t.colors.tertiaryLabel : t.colors.label, ...typography.body }]}>{qty}</Text>
                            </PressableScale>
                          </View>
                        );
                      })}
                      <Divider />
                    </View>
                  )}

                  {chefTip && <ChefTip tip={chefTip} />}

                  {/* The step's first timer is pinned under the scroll view; any others follow the text. */}
                  {stepTimers.length > 1 && <View style={{ gap: 12, marginTop: 24 }}>{stepTimers.map((st, i) => (i > 0 ? timerCard(timerAt(i), st.seconds, st.label, i, false) : null))}</View>}
                </View>
              )}
            </ScrollView>
            </Animated.View>
            </LayoutAnimationConfig>
            </View>
            {/* Content scrolling up fades out under the step bar instead of being cut off. */}
            <LinearGradient pointerEvents="none" colors={[night.bg, `${night.bg}00`]} style={ns.scrollFade} />
            <LinearGradient pointerEvents="none" colors={[night.bg, alpha(roles.bg, 0)]} style={styles.fadeTop} />
            <LinearGradient pointerEvents="none" colors={[alpha(roles.bg, 0), night.bg]} style={[styles.fadeBottom, { bottom: dock }]} />

            {/* Pinned over the bottom of the step: its timer, then the buttons. Always in view without scrolling. */}
            <View style={ns.dock} onLayout={(e) => setDock(Math.round(e.nativeEvent.layout.height))} testID="cook-dock">
          {stepTimers.length > 0 && <View style={ns.pinnedTimer}>{timerCard(timerAt(0), stepTimers[0].seconds, stepTimers[0].label, 0, true)}</View>}

          {/* Footer: back + the one big button. */}
          <BottomBar color={night.bg}>
            {page === 0 ? (
              <Button label="Start step 1" onPress={() => go(1)} accessibilityLabel="Start the first step" style={{ flex: 1 }} testID="start-step-1" />
            ) : (
              <>
                <Button kind="secondary" icon="back" accessibilityLabel="Previous step" onPress={() => go(page - 1)} haptic={null} style={{ width: 56 }} faceStyle={{ paddingHorizontal: 0 }} />
                <Button label={page === steps.length ? 'Finish' : 'Next step'} onPress={() => go(page + 1)} accessibilityLabel={page === steps.length ? 'Finish cooking' : 'Next step'} haptic={null} style={{ flex: 1 }} testID="next-step" />
              </>
            )}
          </BottomBar>
            </View>
          </View>
        </>
      )}

    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers for Get ready and the steps                                  */
/* ------------------------------------------------------------------ */

/** Short, so "OVEN · STEP 1" fits on the timer pill. */
const PREHEAT_LABEL = 'Oven';
const PREHEAT_SECONDS = 12 * 60;

/**
 * The first step that uses the oven: its temperature in your units ("250 °C") and how long to
 * preheat: the recipe's own number when it gives one (a timer on a step that only preheats, or
 * "preheat … for 15 minutes"), else about 12 minutes.
 */
function preheatOf(steps: string[], units: 'metric' | 'us', stepMeta?: Recipe['stepMeta']): { step: number; temp: string; seconds: number } | null {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (!/preheat|oven/i.test(s)) continue;
    const c = s.match(/(\d{2,3})\s*°\s*C/i);
    const f = s.match(/(\d{3})\s*°\s*F/i);
    if (!c && !f) continue;
    // A non-breaking space keeps "°C" with its number.
    const temp = units === 'us' ? (f ? `${f[1]}\u00A0°F` : `${Math.round((Number(c![1]) * 9) / 5 + 32)}\u00A0°F`) : c ? `${c[1]}\u00A0°C` : `${Math.round(((Number(f![1]) - 32) * 5) / 9)}\u00A0°C`;
    const said = s.match(/preheat[^.]*?(\d{1,2})\s*(?:min|minutes)\b/i);
    const onlyPreheat = /preheat/i.test(s) && findTimers(s).length === 0 ? stepMeta?.[i]?.timerSeconds : undefined;
    const seconds = said ? Number(said[1]) * 60 : onlyPreheat && onlyPreheat >= 5 * 60 && onlyPreheat <= 30 * 60 ? onlyPreheat : PREHEAT_SECONDS;
    return { step: i + 1, temp, seconds };
  }
  return null;
}

const STEP_MS = 280;
/**
 * The next step slides in from the right while the old one leaves to the left (Back: the other way round),
 * a full page each, 280 ms. The direction is read as it starts: a leaving page can't be told anything new.
 * Reduce Motion: a fade.
 */
function stepIn(forward: boolean, reduceMotion: boolean, direction: SharedValue<1 | -1>, width: number) {
  if (reduceMotion) return fadeInReduced();
  if (Platform.OS === 'web') return (forward ? SlideInRight : SlideInLeft).duration(STEP_MS);
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateX: direction.get() * width }] },
      animations: { transform: [{ translateX: withTiming(0, { duration: STEP_MS, easing: EASE_OUT }) }] },
    };
  };
}
function stepOut(forward: boolean, reduceMotion: boolean, direction: SharedValue<1 | -1>, width: number) {
  if (reduceMotion) return fadeOutReduced();
  if (Platform.OS === 'web') return (forward ? SlideOutLeft : SlideOutRight).duration(STEP_MS);
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateX: 0 }] },
      animations: { transform: [{ translateX: withTiming(-direction.get() * width, { duration: STEP_MS, easing: EASE_OUT }) }] },
    };
  };
}

const twoDigits = (n: number) => String(n).padStart(2, '0');

/** The step's text, which you can swipe: left = next, right = previous. Every step has its own, so a thrown one stays thrown while it leaves. */
function SwipeStep({ onSwipe, children }: { onSwipe: (dir: 1 | -1) => void; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const drag = useSharedValue(0);
  const { width: screenW } = useWindowDimensions();
  const swipe = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      drag.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      const far = Math.abs(e.translationX) > 60 || Math.abs(e.velocityX) > 500;
      if (far) {
        // Committed: the card keeps going the way you threw it (at least your speed), then the new
        // step slides in from the other side.
        const dir = e.translationX < 0 ? -1 : 1;
        const left = screenW / 0.6 - Math.abs(e.translationX);
        const ms = Math.max(90, Math.min(200, (left / Math.max(1, Math.abs(e.velocityX))) * 1000));
        drag.set(
          withTiming(dir * (screenW / 0.6), { duration: ms, easing: EASE_OUT }, (done) => {
            if (done) scheduleOnRN(onSwipe, dir < 0 ? 1 : -1);
          }),
        );
      } else {
        // Not far enough: spring back, carrying the finger's speed.
        drag.set(withSpring(0, { ...springs.snappy, velocity: e.velocityX }));
      }
    },
  });
  // Follows the finger with a little resistance and tilt. Numbers only in here (UI thread).
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateX: drag.get() * 0.6 }, { rotate: `${drag.get() * 0.02}deg` }] }));
  return (
    <GestureDetector gesture={swipe}>
      <Animated.View style={reduceMotion ? undefined : dragStyle}>{children}</Animated.View>
    </GestureDetector>
  );
}

function StepSegment({ on }: { on: boolean }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(reduceMotion ? withTiming(on ? 1 : 0, { duration: 150 }) : on ? withSpring(1, springs.fill) : withTiming(0, { duration: 160, easing: EASE_CUBIC }));
  }, [on, reduceMotion, v]);
  const fill = useAnimatedStyle(() => (reduceMotion ? { opacity: v.get() } : { opacity: v.get() > 0.01 ? 1 : 0, transform: [{ scaleX: Math.max(0, v.get()) }] }));
  return (
    <View style={ns.segment}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: night.pink, borderRadius: radii.small, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/** The chef's tip: a light bulb, "Chef's tip" and the tip. */
function ChefTip({ tip }: { tip: string }) {
  const t = useTheme();
  // "(I learned that the hard way.)": a closing aside in brackets reads quieter.
  const aside = tip.match(/^(.*?)\s*(\([^)]*\))\s*$/);
  return (
    <View style={[ns.tipCard, { backgroundColor: night.tint }]} testID="chef-tip">
      <View style={ns.tipHead}>
        <Icon name="bulb" size={16} color={night.saffron} />
        <MonoLabel color={t.colors.label}>Chef’s tip</MonoLabel>
      </View>
      <Text style={[t.type.body, { color: t.colors.label, marginTop: 6 }]}>
        {aside ? aside[1] : tip}
        {aside ? <Text style={{ color: t.colors.secondaryLabel }}>{` ${aside[2]}`}</Text> : null}
      </Text>
    </View>
  );
}

/**
 * A timer: a dark card with its label (sky, mono), the big time, a sky bar draining, and one round
 * cream button (start, pause, resume; stop when it rings). Paused or rung: Reset and +1 min below.
 * It never starts on its own. A timer from another step says which ("Oven · step 1").
 */
function NightTimer({ label, seconds, timer: tm, here, step, now, first, onStart, onPause, onResume, onReset, onStop, onAddMinute }: { label: string; seconds: number; timer?: CookTimer; here: boolean; step: number; now: number; first: boolean; onStart: () => void; onPause: () => void; onResume: () => void; onReset: () => void; onStop: () => void; onAddMinute: () => void }) {
  const ringing = tm?.status === 'ringing';
  const done = ringing || tm?.status === 'done';
  const ready = !tm || isReady(tm);
  const running = tm?.status === 'running';
  const started = !!tm && !ready;
  const left = tm ? secondsLeft(tm, now) : seconds;
  const full = tm?.total ?? seconds;
  const reduceMotion = useReducedMotion();
  const drain = useSharedValue(left / full);
  useEffect(() => {
    const to = done ? 0 : Math.max(0, Math.min(1, left / full));
    drain.set(running && !reduceMotion ? withTiming(to, { duration: 1000, easing: Easing.linear }) : to);
  }, [left, full, running, done, reduceMotion, drain]);
  const drainStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: drain.get() }] }));
  const title = !here && tm ? (tm.step === step ? tm.label : `${tm.label} · step ${tm.step}`) : `${durationLabel(seconds)} timer`;
  const main = !tm ? onStart : done ? onStop : running ? onPause : onResume;
  const icon = done ? 'close' : running ? 'pause' : 'play';
  return (
    <Animated.View entering={FadeIn.duration(motionDuration.base)} layout={listLayout(reduceMotion)} style={[ns.timer, { backgroundColor: ringing ? night.tint : night.card, borderColor: ringing ? night.pink : 'transparent' }]} testID={first ? 'timer-card' : undefined}>
      <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityRole={ringing ? 'alert' : undefined} accessibilityLabel={`${label} timer. ${done ? 'Time’s up' : `${clock(left)} left`}`}>
        <MonoLabel color={ringing ? night.pink : night.sky} numberOfLines={1}>
          {ringing ? `Time’s up · ${title}` : title}
        </MonoLabel>
        {/* Each second rolls. Always one line: an hour or more ("1:00:00") is smaller. */}
        <CountUp to={done ? 0 : left} ms={320} format={clock} style={left >= 3600 && !done ? clockLong : clockFace} testID={first ? (done ? 'timer-done' : 'timer-display') : undefined} />
        <View style={ns.drainTrack}>
          <Animated.View style={[ns.drainFill, { backgroundColor: ringing ? night.pink : night.sky }, drainStyle]} />
        </View>
        {/* Always there, so the card never changes height: faded and off until the timer has started. */}
        <View style={ns.timerExtras}>
          <TimerExtra on={started && !done}>
            <Button kind="secondary" size="small" icon="restart" iconColor={night.sky} label="Reset" onPress={onReset} faceStyle={ns.timerChip} testID="timer-reset" />
          </TimerExtra>
          <TimerExtra on={started}>
            <Button kind="secondary" size="small" icon="plus" iconColor={night.sky} label="1 min" accessibilityLabel="Add 1 minute" onPress={onAddMinute} faceStyle={ns.timerChip} testID="timer-add" />
          </TimerExtra>
        </View>
      </View>
      <PressableScale
        onPress={main}
        accessibilityRole="button"
        accessibilityLabel={done ? 'Stop timer' : running ? 'Pause timer' : ready ? `Start a ${durationLabel(seconds)} timer` : 'Resume timer'}
        hitSlop={6}
        style={[ns.timerButton, { backgroundColor: roles.brand }]}
        testID={first ? 'timer-main' : undefined}
      >
        <Icon name={icon} size={18} color={roles.onBrand} />
      </PressableScale>
    </Animated.View>
  );
}

const clockFace = { ...typography.timer, color: roles.ink };
const clockLong = { ...clockFace, fontSize: typography.largeTitle.fontSize };

/** Reset or +1 min: faded and not tappable until it can do something (it keeps its place either way). */
function TimerExtra({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <View style={{ opacity: on ? 1 : 0.4 }} pointerEvents={on ? 'auto' : 'none'} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Finish                                                               */
/* ------------------------------------------------------------------ */

/** The bar at the bottom: 12 above, a 56pt button on its 4pt edge, 12 below (plus the home indicator). */
const FINISH_BAR = 84;
/** Room for everything under the photo, with every line it can have (streak, level, badge, surprise). */
const FINISH_CONTENT = 396;

/**
 * Finished: "Dinner's served.", the one screen after cooking. It all fits without scrolling: the
 * dish, the fox celebrating, how it was, and what this dinner did (time, XP, meals, the week's
 * challenge, the streak, and a new level, badge or small surprise) as single lines. Done goes home;
 * only a streak milestone (3, 7, 14, 30, 50, 100 days) gets its own screen first.
 */
function Finish({ recipe, servings, entry, onRate, onPhoto, onDone }: { recipe: Recipe; servings: number; entry: FinishEntry | null; onRate: (r: Rating) => void; onPhoto: (uri: string) => void; onDone: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const stats = useStats();
  const { fun, cooked } = useStore();
  const [rating, setRating] = useState<Rating | null>(null);
  // From the cooking history, so it's still here if this screen had to open again.
  const photo = cooked.find((c) => c.date === entry?.date)?.photo ?? null;
  const [taken, setTaken] = useState(false);
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    haptics.success();
    playSuccess();
  }, []);

  // Worked out from the screen only, never from the lines below it, so the photo can't jump.
  const photoH = Math.round(Math.max(140, Math.min(width * 0.9, height - insets.bottom - FINISH_BAR - FINISH_CONTENT)));

  const gained = entry ? Math.max(0, stats.xp - entry.xpBefore) : 0;
  const { done, goal } = stats.challenge;
  const streakUp = !!entry && stats.streak > entry.streakBefore;
  const newLevel = entry && stats.level.level > entry.levelBefore ? stats.level : null;
  const newBadges = entry ? BADGES.filter((b) => fun.badges.includes(b.id) && !entry.badgesBefore.includes(b.id)) : [];
  const bonus = entry?.bonus;

  // Only Done leaves this screen. If iOS closes it (or the whole app) behind the camera, it opens again.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const snap = async () => {
    if (entry) await rememberFinish({ recipeId: recipe.id, servings, entry });
    try {
      const uri = await takePhoto();
      if (uri) {
        setTaken(true);
        onPhoto(uri);
        haptics.success();
        toast({ message: 'Photo saved', icon: 'camera' });
      }
    } catch {
      toast({ message: 'Couldn’t open the camera', tone: 'warning' });
    }
    void forgetFinish();
    if (!here.current && entry) {
      handFinish({ recipeId: recipe.id, servings, entry, at: Date.now() });
      router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings), finish: '1' } });
    }
  };
  const next = () => {
    void forgetFinish();
    if (streakUp && streakSticker(stats.streak)) router.replace('/streak');
    else onDone();
  };
  const RATINGS: { value: Rating; label: string }[] = [
    { value: 'meh', label: 'Not again' },
    { value: 'yum', label: 'Good' },
    { value: 'amazing', label: 'Loved it' },
  ];
  const photoStyle = { width, height: photoH };
  const zoom = useSharedValue(reduceMotion ? 1 : 1.04);
  useEffect(() => {
    zoom.set(withTiming(1, { duration: 600, easing: EASE_OUT }));
  }, [zoom]);
  const settle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.get() }] }));
  // Then the news, one line after another, 70 ms apart.
  const news = [
    stats.streak > 0 && <FinishLine key="streak" icon="flameFill" color={night.saffron} text={<CountUp to={stats.streak} from={entry?.streakBefore} delay={LINES_AT + 400} format={(n) => `${n}-day streak`} style={[t.type.headline, { color: t.colors.label }]} />} testID="finish-streak" />,
    newLevel && <FinishLine key="level" icon="star" color={roles.brand} text={`Level ${newLevel.level}: ${newLevel.title}`} testID="finish-level" />,
    newBadges.length > 0 && <FinishLine key="badge" icon={newBadges[0].icon} color={night.green} text={`New ${newBadges.length === 1 ? 'badge' : 'badges'}: ${newBadges.map((b) => b.title).join(', ')}`} testID="finish-badge" />,
    bonus?.kind === 'lucky' && <FinishLine key="lucky" icon="bolt" color={roles.brand} text={`Lucky pan: ${bonus.xp} XP extra`} testID="bonus-lucky" />,
    bonus?.kind === 'sticker' && <FinishLine key="sticker" icon="gift" color={roles.brand} text={`New sticker: ${bonus.name}`} testID="bonus-sticker" />,
  ].filter(Boolean);
  const statStyle = [t.type.subhead, { color: t.colors.secondaryLabel }];

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      {/* Light over the photo; dark over the pale placeholder. */}
      <StatusBar style={photo || recipe.image ? 'light' : 'dark'} animated />
      <View style={[photoStyle, { overflow: 'hidden' }]}>
        {/* The photo settles from a touch too big. */}
        <Animated.View style={settle}>
          <PhotoFrame recipe={recipe} hero radius={0} iconSize={56} style={photoStyle} />
        </Animated.View>
        {/* Your photo pops in over the recipe's, once the camera has slid away. */}
        {photo && (
          <PopIn key={photo} delay={taken && Platform.OS !== 'web' ? 350 : 0} style={StyleSheet.absoluteFill}>
            <PhotoFrame uri={photo} radius={0} accessibilityLabel="Your photo of the dish" style={photoStyle} />
          </PopIn>
        )}
      </View>
      {/* Fits without scrolling; it can only scroll with very large text. */}
      <ScrollView style={styles2.finishScroll} contentContainerStyle={styles2.finishContent} alwaysBounceVertical={false} showsVerticalScrollIndicator={false} testID="finish-content">
        {/* The fox has his own column, so he never covers the recipe's name. */}
        <View style={styles2.finishHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <MonoLabel numberOfLines={1}>{`${recipe.title} · For ${servings}`}</MonoLabel>
            <Animated.View entering={celebrateIn(60, reduceMotion)}>
              <Text style={[t.type.title1, { color: t.colors.label, marginTop: 2 }]} numberOfLines={2} accessibilityRole="header" testID="finish-title">
                {servedTitle(recipe)}
              </Text>
            </Animated.View>
          </View>
          <Mascot pose="celebration" size={96} entrance="drop" delay={700} testID="finish-fox" />
        </View>

        <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 12 }]}>How was it?</Text>
        <View style={styles2.ratings} accessibilityRole="radiogroup" accessibilityLabel="How it was">
          {RATINGS.map((r) => (
            <SelectPop key={r.value} on={rating === r.value} style={{ flex: 1 }}>
            <Button
              label={r.label}
              kind={rating === r.value ? 'selected' : 'secondary'}
              size="small"
              accessibilityRole="radio"
              aria-checked={rating === r.value}
              onPress={() => {
                setRating(r.value);
                onRate(r.value);
              }}
              haptic="select"
              faceStyle={{ minHeight: 48, paddingHorizontal: 4 }}
              testID={`rate-${r.value}`}
            />
            {r.value === 'amazing' && rating === 'amazing' && <FloatHeart />}
            </SelectPop>
          ))}
        </View>

        {/* XP counts up from 0, meals from one less. */}
        <FadeUp delay={LINES_AT} style={styles2.stats} testID="finish-stats">
          <Text style={statStyle}>{`${duration(recipe.minutes)} · `}</Text>
          <CountUp to={gained} from={0} ms={600} delay={LINES_AT + 150} format={(n) => `+${n} XP`} style={statStyle} />
          <Text style={statStyle}>{' · '}</Text>
          <CountUp to={stats.mealsCooked} from={Math.max(0, stats.mealsCooked - 1)} ms={600} delay={LINES_AT + 150} format={(n) => `${n} ${n === 1 ? 'meal' : 'meals'} cooked`} style={statStyle} />
        </FadeUp>
        <FadeUp delay={LINES_AT + 70} style={styles2.challenge}>
          <CountUp to={done} from={Math.max(0, done - 1)} delay={LINES_AT + 250} format={(n) => `${n} of ${goal} dinners this week`} style={[t.type.subhead, { color: t.colors.label }]} testID="finish-challenge" />
          <Segments total={goal} done={done} from={Math.max(0, done - 1)} delay={LINES_AT + 250} color={t.c.ink} track={night.pinkTrack} height={8} gap={4} style={{ flex: 1 }} />
        </FadeUp>

        <View style={styles2.lines}>
          {news.map((line, i) => (
            <FadeUp key={i} delay={LINES_AT + 140 + i * 70}>
              {line}
            </FadeUp>
          ))}
        </View>
      </ScrollView>
      <View style={[styles2.finishBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button kind="secondary" icon="camera" label={photo ? 'Change photo' : 'Add photo'} onPress={snap} faceStyle={{ paddingHorizontal: 18 }} accessibilityLabel={photo ? 'Change the photo of your plate' : 'Add a photo of your plate'} />
        <Button label="Done" onPress={next} style={{ flex: 1 }} testID="finish-done" />
      </View>
      {/* One burst when the screen opens, over everything; nothing after it. */}
      <ConfettiBurst count={36} />
    </View>
  );
}

/** When the lines under the photo start to appear. */
const LINES_AT = 260;

/** One piece of news on the Dinner's served screen: a small icon and a line. */
function FinishLine({ icon, color, text, testID }: { icon: IconName; color: string; text: ReactNode; testID?: string }) {
  const t = useTheme();
  return (
    <View style={styles2.line} testID={testID}>
      <Icon name={icon} size={18} color={color} weight="bold" />
      {typeof text === 'string' ? (
        <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {text}
        </Text>
      ) : (
        text
      )}
    </View>
  );
}

const styles2 = StyleSheet.create({
  finishScroll: { flex: 1 },
  finishContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  finishHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  ratings: { flexDirection: 'row', gap: 10, marginTop: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  challenge: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  lines: { gap: 6, marginTop: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  finishBar: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 12, backgroundColor: night.bg },
});

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

/** The same duration said twice in one step ("8 minutes … 8 minutes") gets one timer. */
const uniqueTimers = (list: { label: string; seconds: number }[]) => list.filter((x, i) => list.findIndex((y) => y.label === x.label) === i);

/** First sentence of a step, short enough for the Lock Screen. */
const shortStep = (step: string) => {
  const first = step.split(/(?<=[.!?])\s/)[0] ?? step;
  return first.length > 48 ? `${first.slice(0, 46).trimEnd()}…` : first;
};


/** First sentence of a step, short enough for the Lock Screen. */

/** The soft fade where the step meets the timer and the buttons. */
const FADE = 28;

const NOTE_KEY = 'pantry-pop-timer-note-seen';

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  headerSide: { width: 48, alignItems: 'flex-start', justifyContent: 'center' },
  headerCenter: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  readyPill: { alignSelf: 'center', minHeight: 40, paddingHorizontal: 16, borderRadius: radii.chip, borderWidth: 2, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  gatherList: { backgroundColor: pop.white, borderRadius: radii.card, borderWidth: 2, borderColor: pop.line, overflow: 'hidden', borderCurve: 'continuous' },
  gatherRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8 },
  gatherRowName: { flex: 1, ...typography.headline, color: pop.ink },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 4 },
  progressRow: { paddingHorizontal: 16, paddingVertical: 4 },
  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 20 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: FADE },
  // A full 44pt tap area around each 12pt segment.
  segmentTap: { flex: 1, height: 44, marginVertical: -12, justifyContent: 'center' },
  segment: { height: 12, borderRadius: radii.chip, borderWidth: 2, borderColor: pop.line },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  bonusIcon: { width: 44, height: 44, borderRadius: radii.chip, borderWidth: 2, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  tomorrow: { gap: 12, padding: 12 },
  tomorrowRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tomorrowText: { flex: 1, minWidth: 0 },
  tomorrowThumb: { width: 64, height: 64 },
  drainTrack: { height: 8, borderRadius: radii.chip, backgroundColor: pop.track, overflow: 'hidden', marginVertical: 6 },
  drainFill: { flex: 1, backgroundColor: pop.tomato, transformOrigin: 'left' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: radii.chip, borderWidth: 2, borderColor: pop.line, paddingLeft: 12, paddingRight: 4, minHeight: 36 },
  pillMain: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingRight: 8 },
  pillStop: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingTop: 24, paddingBottom: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tileShadow: { position: 'absolute', left: 0, right: 0, top: 5, bottom: 0, borderRadius: radii.card, backgroundColor: 'transparent' },
  // At least 92 tall; a long name makes the tile (and its row partner) taller instead of being cut.
  // Same height for every tile (room for a 2-line name + the amount), text top-aligned under the circle.
  tile: { flex: 1, height: 116, borderRadius: radii.card, borderWidth: 2, borderColor: pop.line, padding: 12, justifyContent: 'flex-start', gap: 8, borderCurve: 'continuous' },
  tileEmpty: { width: 24, height: 24, borderRadius: radii.chip, borderWidth: 2, borderStyle: 'dashed', borderColor: pop.line },
  tileCheck: { width: 26, height: 26, borderRadius: radii.chip, borderWidth: 2, borderColor: pop.line, backgroundColor: pop.white, alignItems: 'center', justifyContent: 'center' },
  tileName: { ...typography.headline, color: pop.ink },
  tileQty: { ...typography.footnote, color: pop.inkMuted },
  stepCard: { paddingHorizontal: 20, paddingTop: 36, paddingBottom: 20, gap: 16 },
  stepFox: { position: 'absolute', top: -40, right: 14 },
  stepBadge: { position: 'absolute', top: -26, left: 18, width: 50, height: 50, borderRadius: radii.chip, borderWidth: 2.5, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  stepText: { ...typography.title1, fontFamily: typography.title2.fontFamily },
  // Long steps (over 120 characters) a little smaller; the step area scrolls if it still doesn't fit.
  stepChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tip: { borderWidth: 2, borderStyle: 'dashed', borderColor: pop.line, borderRadius: radii.card, padding: 14 },
  timerFace: { gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  timerClock: { ...typography.timer },
  timerBtns: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  stopFace: { minHeight: 48, paddingHorizontal: 18 },
  sheetHead: { flexDirection: 'row', alignItems: 'center' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  finish: { paddingHorizontal: 20, gap: 22, alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  finishTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, alignSelf: 'stretch' },
  finishPhoto: { width: 200, height: 200 },
  finishTitle: { ...typography.largeTitle, textAlign: 'center' },
  rewards: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  reward: { alignItems: 'center', gap: 2, paddingVertical: 14, paddingHorizontal: 10 },
  ratings: { flexDirection: 'row', gap: 10 },
  rating: { minHeight: 48, paddingHorizontal: 8, borderRadius: radii.button, borderWidth: 2.5, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  ratingText: { ...typography.headline, color: pop.ink, textAlign: 'center' },
  later: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

export default withProfiler('Cook', CookMode);

/* Styles for Get ready and the steps (the redesign). */
const ns = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12 },
  headerSide: { width: 56 },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 6 },
  segment: { height: 4, borderRadius: radii.chip, backgroundColor: night.track, overflow: 'hidden' },
  // The bottom padding is set where it's used: the timer and buttons over it, the fade, and 16.
  content: { paddingHorizontal: 20, paddingTop: 22 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: night.bg },
  pinnedTimer: { paddingHorizontal: 20, paddingTop: 4 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10 },
  timerPills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 6 },
  skyPill: { borderWidth: 1, borderColor: roles.border, height: 36, paddingHorizontal: 14, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  skyPillText: { ...typography.headline },
  bigNumber: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, paddingHorizontal: 20, paddingTop: 14 },
  stepContent: { paddingTop: 12 },
  scrollFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
  // Line height above the font size: the tall condensed digits are never clipped (they roll in a box this tall).
  number: { ...typography.display },
  numberOf: { ...typography.title1, lineHeight: numberLine(28) },
  inStepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  tipCard: { marginTop: 26, borderRadius: radii.card, borderCurve: 'continuous', padding: 16 },
  tipHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timer: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: radii.card, borderCurve: 'continuous', padding: 18, borderWidth: 2 },
  drainTrack: { height: 4, borderRadius: radii.chip, backgroundColor: night.track, overflow: 'hidden', marginTop: 6 },
  drainFill: { height: 4, borderRadius: radii.chip, transformOrigin: 'left' },
  timerExtras: { flexDirection: 'row', gap: 10, marginTop: 10 },
  timerChip: { minHeight: 36, paddingHorizontal: 12, gap: 6 },
  // An icon button like the others (40pt), but orange with a white icon: the timer's main control.
  timerButton: { width: 40, height: 40, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
});
