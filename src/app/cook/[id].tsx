import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { withProfiler } from '../../lib/devProfiler';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance, type StyleProp, type TextStyle } from 'react-native';
import { MAX_FONT_SCALE, Text } from '../../components/Text';
import Animated, {
  FadeIn,
  FadeOut,
  FadeInLeft,
  FadeInRight,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  Easing,
  interpolateColor,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar } from '../../components/BottomBar';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfettiBurst } from '../../components/ConfettiBurst';
import { EASE_CUBIC, EASE_OUT, celebrateIn, duration as motionDuration, listLayout, springs, uiEase } from '../../motion';
import { scheduleOnRN } from 'react-native-worklets';
import { mainIngredient, rollBonus, type Bonus } from '../../lib/bonus';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { PopButton } from '../../components/pop';
import { EmptyState } from '../../components/ui';
import type { Ingredient, Rating, Recipe } from '../../data/mock';
import { clock, isReady, secondsLeft, type CookTimer } from '../../lib/cookTimers';
import { haptics } from '../../lib/haptics';
import { takePhoto } from '../../lib/photos';
import { playSound, playSuccess } from '../../lib/sounds';
import { duration, keepTogether, noWidow } from '../../lib/text';
import { ingredientsInStep, splitTip, warnStepProblems } from '../../lib/steps';
import { durationLabel, findTimers } from '../../lib/timers';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { mergeSameIngredients } from '../../lib/groceries';
import { useStore } from '../../state/store';
import { useTimers } from '../../state/timers';
import { fonts, night, pop, useTheme } from '../../theme';
import { PhotoFrame } from '../../components/PhotoFrame';
import { TopFade } from '../../components/TopFade';
import { FOX_SIZE, Mascot, MascotPerch, foxReact, mascotWidth } from '../../components/mascot/Fox';
import { servePoseFor } from '../../components/mascot/controller';
import { CheckCircle as NightCheck, Divider, MonoLabel, PinkCard, RoundButton, Segments, SpeechBubble, StatsRow, TextButton } from '../../components/night';
import { useStats } from '../../state/stats';
import { chefTips } from '../../data/chefTips';
import { stickers } from '../../data/stickers';
import { PressableScale } from '../../components/PressableScale';

/** What finishing recorded: the history entry's date, and the XP, streak and challenge just before it. */
type FinishEntry = { date: string; xpBefore: number; streakBefore: number; challengeBefore: number; bonus: Bonus };

function CookMode() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; servings?: string; step?: string }>();
  const { getRecipe, profile } = useStore();
  const recipe = getRecipe(params.id);
  if (!recipe) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.colors.background }}>
        <EmptyState icon="fork" fox="oops" title="Oops, that recipe’s gone" message="It may have been removed." action={{ label: 'Close', onPress: () => router.back() }} />
      </View>
    );
  }
  // Opened from the recipe page with its servings; from anywhere else (Home, You, a reminder), sized
  // for your household like the recipe page.
  return <CookSession key={recipe.id} recipe={recipe} servings={Number(params.servings) || profile.household || recipe.servings || 1} startStep={Number(params.step) || 0} />;
}


function CookSession({ recipe, servings, startStep = 0 }: { recipe: Recipe; servings: number; startStep?: number }) {
  // The screen stays on while you cook. Leaving quickly can deactivate before activation finishes; that's harmless.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const store = useStore();
  const { units, logCooked, rateCooked, setCookedPhoto, fun, claimBonus } = store;

  // Opened from another recipe's timer pill: straight to that timer's step.
  const [page, setPage] = useState(() => Math.min(Math.max(0, startStep), recipe.steps.length)); // 0 = get ready, 1..n = steps, n+1 = finish
  // Kept for the whole cook: going back never resets what you've set out.
  const [gathered, setGathered] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(false);
  // Which way the last move went, so the next step slides in from the right side.
  const [forward, setForward] = useState(true);
  // The cooking-history entry made when you finish, and your XP and level just before it.
  const [entry, setEntry] = useState<FinishEntry | null>(null);
  // Timers live app-wide (src/state/timers.tsx): they keep going outside Cook Mode and ring when the app is closed.
  const { timers, now, support, start, pause, resume, reset, stop, addTime } = useTimers();
  // A timer just finished: the fox cheers.
  const ringing = timers.filter((tm) => tm.status === 'ringing').length;
  const wasRinging = useRef(ringing);
  useEffect(() => {
    if (ringing > wasRinging.current) foxReact('cheer');
    wasRinging.current = ringing;
  }, [ringing]);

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
  const reduceMotion = useReducedMotion();
  const drag = useSharedValue(0);
  const { width: screenW } = useWindowDimensions();
  // Committed: the next step comes in and the card's drag resets (it was thrown off-screen).
  const onSwipe = useCallback(
    (dir: 1 | -1) => {
      drag.set(0);
      swipeTo.current(dir);
    },
    [drag],
  );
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

  // One source for XP, the streak and the challenge (cooked dinners, leftovers and freezes).
  const stats = useStats();

  const go = (p: number) => {
    const next = Math.max(0, Math.min(last, p));
    // A finished step lands with a medium tap; going back is a light selection.
    if (next > page) {
      haptics.medium();
      // A step done: the fox nods along.
      if (page >= 1) foxReact('nod');
    } else haptics.select();
    setForward(next >= page);
    // A finished timer doesn't follow you to the next step. Running ones keep counting.
    for (const tm of timers) if (tm.status === 'ringing' || tm.status === 'done') stop(tm.id);
    // Finishing logs the meal once: streak, XP and history update right away.
    if (next === last && !entry) {
      const before = { xpBefore: stats.xp, streakBefore: stats.streak, challengeBefore: stats.challenge.done };
      const date = logCooked(recipe.id, servings);
      // The one small surprise for finishing (see lib/bonus.ts): a tip, double XP, or a new sticker.
      const bonus = rollBonus(recipe, fun.stickers ?? [], Math.random(), Math.random());
      if (bonus.kind === 'lucky') claimBonus({ xp: bonus.xp });
      if (bonus.kind === 'sticker') claimBonus({ sticker: bonus.id });
      setEntry({ date, ...before, bonus });
    }
    setPage(next);
  };

  const startTimer = (label: string, seconds: number) => {
    start({ label, total: seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: page, stepText: shortStep(steps[page - 1] ?? '') });
    haptics.success();
    // Said once, the first time: where timers can and can't ring.
    if (support.reason) {
      AsyncStorage.getItem(NOTE_KEY)
        .then((seen) => {
          if (seen) return;
          AsyncStorage.setItem(NOTE_KEY, '1').catch(() => {});
          toast({ message: support.reason === 'expo-go' ? 'In Expo Go, timers only ring while the app is open.' : 'On the web, timers only ring while this page is open.', icon: 'info', tone: 'info' });
        })
        .catch(() => {});
    }
  };

  // Opened from a link there is nothing to go back to, so land on the recipe instead.
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/recipe/[id]', params: { id: recipe.id } }));
  const goHome = () => (router.canDismiss() ? router.dismissTo('/') : router.replace('/'));

  /** "300 g chicken breast", scaled and in your units. */
  const amountOf = (ing: Ingredient) => {
    const shown = amountFor(ing, servings, recipe.servings, units);
    return `${shown.text} ${ingredientLabel(ing.name, shown)}`.trim();
  };
  /** The tile's two lines: "Cooked rice" (sentence case, like the recipe) and "400 g". */
  const partsOf = (ing: Ingredient, total = false) => {
    const shown = amountFor(ing, servings, recipe.servings, units);
    const name = ingredientLabel(ing.name, shown);
    return { name: name.charAt(0).toUpperCase() + name.slice(1), qty: total && shown.text ? `${shown.text} total` : shown.text };
  };
  // The same ingredient listed twice (salt for the chicken, salt for the flour) is one thing to set
  // out: one tile with the total. The steps keep both lines.
  const gatherTiles = useMemo(() => mergeSameIngredients(recipe.ingredients), [recipe.ingredients]);
  // A line in the ingredients sheet ticks the tile it was merged into.
  const tileOf = useMemo(() => Object.fromEntries(gatherTiles.flatMap((g) => g.lines.map((l) => [l, g.key]))), [gatherTiles]);
  const toggleGathered = (key: string) => {
    const next = { ...gathered, [key]: !gathered[key] };
    setGathered(next);
    if (gathered[key]) return haptics.tap();
    // Set out: a soft tick. The last one: a small "ready" moment (a chime and a success buzz).
    if (gatherTiles.every((g) => next[g.key])) {
      haptics.success();
      playSound('celebrate');
    } else {
      haptics.medium();
      foxReact('hop');
      playSound('tick');
    }
  };
  const setOut = gatherTiles.filter((g) => gathered[g.key]).length;
  const allOut = setOut === gatherTiles.length;
  // Ingredient pills ticked off as they go in the pan (any step).
  const [used, setUsed] = useState<Record<string, boolean>>({});
  // "I've got everything": ticks every tile at once (or unticks them all again).
  const gatherAll = () => {
    setGathered(Object.fromEntries(gatherTiles.map((g) => [g.key, !allOut])));
    if (allOut) haptics.tap();
    else {
      haptics.success();
      playSound('celebrate');
    }
  };

  const onStep = page >= 1 && page <= steps.length;
  // Checked recipe text already gives °C and °F: shown exactly as written.
  const stepText = onStep ? (recipe.source === 'pantry-pop' ? steps[page - 1] : convertStepText(steps[page - 1], units)) : '';
  const { main, tip } = splitTip(stepText);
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
  const timerFor = (label: string) => timers.find((tm) => tm.recipeId === recipe.id && tm.step === page && tm.label === label);
  // A step shows cards for its own timers only. This recipe's timers that are going (or ringing)
  // anywhere else float as small pills at the top ("Step 2 · 2:41"); tap one to go to its step.
  // Timers from other recipes don't show here.
  const elsewhere = onStep ? timers.filter((tm) => tm.recipeId === recipe.id && (tm.status === 'running' || tm.status === 'ringing') && !(tm.step === page && stepTimers.some((s) => s.label === tm.label))) : [];

  // Every step starts at the top (the scroll position used to carry over to the next step).
  const scroller = useRef<ScrollViewInstance>(null);
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [page]);

  useEffect(() => {
    swipeTo.current = (dir) => {
      if (onStep) go(page + dir);
    };
  });

  const preheatTimer = preheat ? timers.find((tm) => tm.recipeId === recipe.id && tm.label === PREHEAT_LABEL) : undefined;
  // A chef's tip for the step: the recipe's own ("Tip: …"), or one general tip on the middle step.
  // A general tip only on the step it really fits (the same ingredient and the same kind of
  // action: "pat chicken dry" on the step that fries the chicken, never on a sauce step).
  const fitted = useMemo(() => fittingTip(recipe, steps), [recipe, steps]);
  const chefTip = tip ?? (onStep && fitted?.step === page ? fitted.tip : null);
  const timerCard = (tm: CookTimer | undefined, seconds: number, label: string, key: string, first: boolean, here: boolean) => (
    <NightTimer
      key={key}
      label={label}
      seconds={seconds}
      timer={tm}
      here={here}
      step={page}
      now={now}
      first={first}
      onStart={() => startTimer(label, seconds)}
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
      <StatusBar style="light" />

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
                <View testID="gather-count">
                  <MonoLabel numberOfLines={1}>{`${recipe.title} · Get ready`}</MonoLabel>
                </View>
              ) : (
                <Text style={[t.type.headline, { color: t.colors.secondaryLabel }]} numberOfLines={1} testID="cook-progress" accessibilityLabel={`${recipe.title}, step ${page} of ${steps.length}`}>
                  {recipe.title}
                </Text>
              )}
            </View>
            <View style={[ns.headerSide, { alignItems: 'flex-end' }]}>
              {page > 0 && <RoundButton icon="list" label="Show all ingredients" onPress={() => setListOpen(true)} size={40} />}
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
                    style={[ns.skyPill, { backgroundColor: ringingHere ? night.pinkTint : night.skyTint }]}
                    testID="timer-pill"
                  >
                    <Text style={[ns.skyPillText, { color: ringingHere ? night.pink : night.sky, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>{`${where} · ${time}`}</Text>
                  </PressableScale>
                );
              })}
            </Animated.View>
          )}

          <View style={{ flex: 1 }}>
            <ScrollView ref={scroller} style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={ns.content}>
              {page === 0 && (
                <Animated.View key="gather" entering={stepIn(forward, reduceMotion)}>
                  {/* The title on its own line; the bubble and the fox under it, side by side (nothing overlaps). */}
                  <Text style={[t.type.hero, { color: t.colors.label }]} accessibilityRole="header">
                    Before you start
                  </Text>
                  <View style={ns.readyTop}>
                    <SpeechBubble tail="right" tailAt={0.6} style={{ flex: 1 }}>
                      {allOut ? 'All here. Let’s cook!' : 'Put it all on the counter first. Future you will say thanks.'}
                    </SpeechBubble>
                    <Mascot pose={allOut ? 'celebration' : 'cooking'} size={FOX_SIZE.perch + 16} shadow reacts says="cookingStep" sayVars={{ dish: recipe.title }} testID="gather-fox" />
                  </View>
                  <View style={{ marginTop: 22 }}>
                    {preheat && (
                      <View>
                        <Divider />
                        <View style={ns.readyRow}>
                          <NightCheck checked={!!preheatTimer} />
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
                                : start({ label: PREHEAT_LABEL, total: preheat.seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: preheat.step, stepText: shortStep(steps[preheat.step - 1] ?? '') })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={preheatTimer ? `Oven timer, ${clock(secondsLeft(preheatTimer, now))} left` : `Start a ${Math.round(preheat.seconds / 60)} minute oven timer`}
                            style={[ns.skyPill, { backgroundColor: night.skyTint }]}
                            testID="preheat-start"
                          >
                            <Text style={[ns.skyPillText, { color: night.sky }]}>{preheatTimer ? clock(secondsLeft(preheatTimer, now)) : `Start ${clock(preheat.seconds)}`}</Text>
                          </PressableScale>
                        </View>
                      </View>
                    )}
                    {gatherTiles.map(({ key, item, parts }) => {
                      const { name, qty } = partsOf(item, parts > 1);
                      const note = item.note ? `${qty ? `${qty} · ` : ''}${item.note}` : qty;
                      const on = !!gathered[key];
                      return (
                        <View key={key}>
                          <Divider />
                          <PressableScale onPress={() => toggleGathered(key)} haptic={null} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={qty ? `${qty} ${name}` : name} style={ns.readyRow}>
                            <NightCheck checked={on} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <FadeInk on={on} from={t.colors.label} to={t.colors.secondaryLabel} style={t.type.item}>
                                {name}
                              </FadeInk>
                              {note ? <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{note}</Text> : null}
                            </View>
                          </PressableScale>
                        </View>
                      );
                    })}
                  </View>
                  <TextButton label={allOut ? 'Untick all' : 'I’ve got everything'} onPress={gatherAll} style={{ marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 0 }} />
                </Animated.View>
              )}

              {onStep && (
                <Animated.View key={page} entering={stepIn(forward, reduceMotion)}>
                  {/* Swipe the step: left = next, right = previous (as well as the buttons). */}
                  <GestureDetector gesture={swipe}>
                    <Animated.View style={reduceMotion ? undefined : dragStyle}>
                      <View style={ns.bigNumber} accessibilityElementsHidden>
                        {/* Plain text: it arrives with the step's slide. (A digit roll on top of the slide split the digits mid-roll on iPhone.) */}
                        <Text style={[ns.number, { color: night.pink, fontVariant: ['tabular-nums'] }]} numberOfLines={1} testID="step-number">
                          {String(page).padStart(2, '0')}
                        </Text>
                        <Text style={[ns.numberOf, { color: t.colors.secondaryLabel }]}>{`/ ${String(steps.length).padStart(2, '0')}`}</Text>
                        {/* Without a chef's tip on this step, the fox cooks along here (and nods when you finish a step). */}
                        {!chefTip && (
                          <>
                            <View style={{ flex: 1 }} />
                            <Mascot pose="cooking" size={FOX_SIZE.small + 8} shadow reacts mood="calm" says="cookingStep" sayVars={{ dish: recipe.title, step: page, steps: steps.length }} testID="step-fox" />
                          </>
                        )}
                      </View>
                      <Text style={[t.type.step, stepSize(main), t.noWidows.style, { color: t.colors.label, marginTop: 10 }]} {...t.noWidows.props} testID="cook-step" accessibilityRole="header">
                        {keepTogether(main)}
                      </Text>
                    </Animated.View>
                  </GestureDetector>

                  {inStep.length > 0 && (
                    <View style={{ marginTop: 22 }} testID="in-step">
                      {inStep.map((ing) => {
                        const { name, qty } = partsOf(ing);
                        const on = !!used[ing.id];
                        return (
                          <View key={ing.id}>
                            <Divider />
                            {/* Tap one once it's in the pan: it dims (tap again to undo). */}
                            <PressableScale onPress={() => setUsed((u) => ({ ...u, [ing.id]: !u[ing.id] }))} haptic={on ? 'tap' : 'medium'} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}${on ? ', used' : ''}`} style={ns.inStepRow}>
                              <Text style={[t.type.item, { color: on ? t.colors.tertiaryLabel : t.colors.label, flex: 1 }]}>{name}</Text>
                              <Text style={[t.type.mono, { color: on ? t.colors.tertiaryLabel : t.colors.label, fontSize: 16 }]}>{qty}</Text>
                            </PressableScale>
                          </View>
                        );
                      })}
                      <Divider />
                    </View>
                  )}

                  {chefTip && <ChefTip tip={chefTip} />}

                  <View style={{ gap: 12, marginTop: 24 }}>
                    {stepTimers.map((st, i) => timerCard(timerFor(st.label), st.seconds, st.label, st.label, i === 0, true))}
                  </View>
                </Animated.View>
              )}
            </ScrollView>
            {/* Content scrolling up fades out under the step bar instead of being cut off. */}
            <LinearGradient pointerEvents="none" colors={[night.bg, `${night.bg}00`]} style={ns.scrollFade} />
            <LinearGradient pointerEvents="none" colors={[night.bg, 'rgba(14,13,12,0)']} style={styles.fadeTop} />
            <LinearGradient pointerEvents="none" colors={['rgba(14,13,12,0)', night.bg]} style={styles.fadeBottom} />
          </View>

          {/* Footer: back + the one big button. */}
          <BottomBar color={night.bg}>
            {page === 0 ? (
              <PopButton label="Start step 1" onPress={() => go(1)} accessibilityLabel="Start the first step" style={{ flex: 1 }} testID="start-step-1" />
            ) : (
              <>
                <PopButton kind="secondary" icon="back" accessibilityLabel="Previous step" onPress={() => go(page - 1)} haptic={null} style={{ width: 56 }} faceStyle={{ paddingHorizontal: 0 }} />
                <PopButton label={page === steps.length ? 'Finish' : 'Next step'} onPress={() => go(page + 1)} accessibilityLabel={page === steps.length ? 'Finish cooking' : 'Next step'} haptic={null} style={{ flex: 1 }} testID="next-step" />
              </>
            )}
          </BottomBar>
        </>
      )}

      {/* Every ingredient, any time, without leaving the step. */}
      <BottomSheet visible={listOpen} onClose={() => setListOpen(false)} accessibilityLabel="Ingredients">
        {() => (
          <>
            <Text style={[t.type.title2, { color: t.colors.label, marginTop: 4 }]} accessibilityRole="header">
              Ingredients
            </Text>
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginBottom: 8 }]}>
              For {servings} {servings === 1 ? 'person' : 'people'}
            </Text>
            {recipe.ingredients.map((ing, i) => {
              const key = tileOf[`${ing.id}-${i}`] ?? `${ing.id}-${i}`;
              return (
                <View key={`${ing.id}-${i}`}>
                  {i > 0 && <Divider />}
                  <PressableScale onPress={() => toggleGathered(key)} haptic={null} accessibilityRole="checkbox" aria-checked={!!gathered[key]} accessibilityLabel={amountOf(ing)} style={ns.sheetRow}>
                    <NightCheck checked={!!gathered[key]} />
                    <Text style={[t.type.item, { color: gathered[key] ? t.colors.secondaryLabel : t.colors.label, flex: 1 }]}>{amountOf(ing)}</Text>
                  </PressableScale>
                </View>
              );
            })}
          </>
        )}
      </BottomSheet>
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

/** Words that say which ingredient a tip is about. */
const TIP_FOOD: Record<string, RegExp> = {
  chicken: /chicken/,
  rice: /\brice\b/,
  pasta: /pasta|spaghetti|penne|noodle|linguine|fusilli|rigatoni/,
  egg: /\beggs?\b/,
  potato: /potato/,
  tomato: /tomato/,
  mushroom: /mushroom/,
  cheese: /cheese|parmesan|feta|mozzarella|cheddar/,
  pastry: /pastry|dough/,
  chocolate: /chocolate/,
  pepper: /\bpeppers?\b/,
};
/** What a tip is about doing; the step must do it too. */
const TIP_ACTIONS = ['pan', 'fry', 'sear', 'brown', 'rest', 'slice', 'rinse', 'boil', 'water', 'sauce', 'oven', 'bake', 'roast', 'salt', 'stir', 'melt', 'grate', 'crisp', 'dry', 'heat', 'oil', 'lid', 'season', 'lemon', 'char'];

/**
 * The one general chef's tip for this recipe and the step it fits: the tip's ingredient is in the
 * step (or it's an any-dish tip) and the step does what the tip is about. None when nothing fits.
 */
function fittingTip(recipe: Recipe, steps: string[]): { step: number; tip: string } | null {
  const key = mainIngredient(recipe);
  const pool = [...chefTips.filter((x) => x.key === key), ...chefTips.filter((x) => x.key === 'any')];
  for (const { key: k, tip } of pool) {
    const acts = TIP_ACTIONS.filter((a) => new RegExp(`\\b${a}`, 'i').test(tip));
    if (!acts.length) continue;
    for (let i = 0; i < steps.length; i++) {
      const text = steps[i].toLowerCase();
      const food = k === 'any' || (TIP_FOOD[k]?.test(text) ?? false);
      if (food && acts.some((a) => new RegExp(`\\b${a}`).test(text))) return { step: i + 1, tip };
    }
  }
  return null;
}

/**
 * The next step slides in from the side you're heading to (40pt, 260 ms, strong ease-out) while it
 * fades in. Reduce Motion: a fade.
 */
function stepIn(forward: boolean, reduceMotion: boolean) {
  if (reduceMotion) return FadeIn.duration(160);
  const base = uiEase((forward ? FadeInRight : FadeInLeft).duration(260));
  return Platform.OS === 'web' ? base : base.withInitialValues({ opacity: 0, transform: [{ translateX: forward ? 40 : -40 }] });
}

/** A thin step segment that fills pink from the left with a spring. Reduce Motion: a fade. */
/** Text whose color cross-fades (150 ms) between `from` and `to`, e.g. a ticked row dimming. */
function FadeInk({ on, from, to, style, children }: { on: boolean; from: string; to: string; style: StyleProp<TextStyle>; children: ReactNode }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(withTiming(on ? 1 : 0, { duration: motionDuration.fast, easing: EASE_OUT }));
  }, [on, v]);
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(v.get(), [0, 1], [from, to]) }));
  return (
    <Animated.Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[style, ink]}>
      {children}
    </Animated.Text>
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
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: night.pink, borderRadius: 2, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/** The chef's tip card, with the fox in his chef hat peeking out from behind its left edge. */
function ChefTip({ tip }: { tip: string }) {
  const t = useTheme();
  // He's 104pt tall and sits 12pt below the card's top: his cut edge (7%–94% of his height, so 19.5pt
  // to 110pt) stays on the straight part of the card's edge, clear of the 16pt rounded corners (the
  // card is at least 128 tall).
  const fox = 104;
  const peek = Math.round(mascotWidth('chefpeek', fox) * (802 / 890));
  // "(I learned that the hard way.)": a closing aside in brackets reads quieter.
  const aside = tip.match(/^(.*?)\s*(\([^)]*\))\s*$/);
  return (
    <View style={{ marginTop: 26, marginLeft: peek - 4 }} testID="chef-tip">
      <MascotPerch pose="chefpeek" size={fox} side="left" inset={12} popIn={false} reacts />
      <View style={[ns.tipCard, { backgroundColor: night.amberTint }]}>
        <MonoLabel color={night.saffron}>Chef’s tip</MonoLabel>
        <Text style={[t.type.body, { color: t.colors.label, marginTop: 8, fontSize: 17, lineHeight: 24 }]}>
          {aside ? aside[1] : tip}
          {aside ? <Text style={{ color: t.colors.secondaryLabel }}>{` ${aside[2]}`}</Text> : null}
        </Text>
      </View>
    </View>
  );
}

/**
 * A timer: a dark card with its label (sky, mono), the big time, a sky bar draining, and one round
 * cream button (start, pause, resume; stop when it rings). Paused or rung: Reset and +1 min below.
 * It never starts on its own. A timer from another step says which ("Oven · step 1").
 */
function NightTimer({ label, seconds, timer: tm, here, step, now, first, onStart, onPause, onResume, onReset, onStop, onAddMinute }: { label: string; seconds: number; timer?: CookTimer; here: boolean; step: number; now: number; first: boolean; onStart: () => void; onPause: () => void; onResume: () => void; onReset: () => void; onStop: () => void; onAddMinute: () => void }) {
  const t = useTheme();
  const ringing = tm?.status === 'ringing';
  const done = ringing || tm?.status === 'done';
  const ready = !tm || isReady(tm);
  const running = tm?.status === 'running';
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
    <Animated.View entering={FadeIn.duration(motionDuration.base)} layout={listLayout(reduceMotion)} style={[ns.timer, { backgroundColor: ringing ? night.pinkTint : night.card, borderColor: ringing ? night.pink : 'transparent' }]} testID={first ? 'timer-card' : undefined}>
      <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityRole={ringing ? 'alert' : undefined} accessibilityLabel={`${label} timer. ${done ? 'Time’s up' : `${clock(left)} left`}`}>
        <MonoLabel color={ringing ? night.pink : night.sky} numberOfLines={1}>
          {ringing ? `Time’s up · ${title}` : title}
        </MonoLabel>
        {/* Always one line: an hour or more ("1:00:00") starts smaller and still shrinks if it must. */}
        <Text style={[ns.clock, left >= 3600 && !done && ns.clockLong, { color: t.colors.label }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} testID={first ? (done ? 'timer-done' : 'timer-display') : undefined}>
          {done ? '0:00' : clock(left)}
        </Text>
        <View style={ns.drainTrack}>
          <Animated.View style={[ns.drainFill, { backgroundColor: ringing ? night.pink : night.sky }, drainStyle]} />
        </View>
        {tm && !ready && !running && (
          <Animated.View entering={FadeIn.duration(motionDuration.tab).delay(60)} exiting={FadeOut.duration(120)} style={ns.timerExtras}>
            {/* Real (small) buttons, so they never look disabled. */}
            {!done && <PopButton kind="secondary" size="small" icon="restart" iconColor={night.sky} label="Reset" onPress={onReset} faceStyle={ns.timerChip} testID="timer-reset" />}
            <PopButton kind="secondary" size="small" icon="plus" iconColor={night.sky} label="1 min" accessibilityLabel="Add 1 minute" onPress={onAddMinute} faceStyle={ns.timerChip} testID="timer-add" />
          </Animated.View>
        )}
      </View>
      <PressableScale
        onPress={main}
        accessibilityRole="button"
        accessibilityLabel={done ? 'Stop timer' : running ? 'Pause timer' : ready ? `Start a ${durationLabel(seconds)} timer` : 'Resume timer'}
        style={[ns.timerButton, { backgroundColor: night.cream }]}
        testID={first ? 'timer-main' : undefined}
      >
        <Icon name={icon} size={22} color={night.onBright} />
      </PressableScale>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Finish                                                               */
/* ------------------------------------------------------------------ */

const TO_GO = ['Challenge done!', 'One to go!', 'Two to go!', 'Three to go!', 'Four to go!', 'Five to go!'];

/**
 * Finished (redesign 06): "Dinner's served." The photo, the fox serving the dish on the weekly
 * challenge card, time / XP earned / meals cooked, how it was, a photo of your plate and Done.
 * Done goes on to the Streak screen when tonight's dinner grew the streak, then to Challenge
 * complete when it was the 5th dinner of the week; otherwise straight home.
 */
function Finish({ recipe, servings, entry, onRate, onPhoto, onDone }: { recipe: Recipe; servings: number; entry: FinishEntry | null; onRate: (r: Rating) => void; onPhoto: (uri: string) => void; onDone: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const stats = useStats();
  const finishY = useSharedValue(0);
  const onFinishScroll = useAnimatedScrollHandler((e) => {
    finishY.set(e.contentOffset.y);
  });
  const [rating, setRating] = useState<Rating | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    haptics.success();
    playSuccess();
  }, []);

  const gained = entry ? Math.max(0, stats.xp - entry.xpBefore) : 0;
  // Your first XP: the fox explains it once, right where "+50 XP" appears.
  const { fun, markXpHintSeen } = useStore();
  const [xpHint] = useState(() => !!entry && stats.mealsCooked === 1 && !fun.seenXpHint);
  useEffect(() => {
    if (xpHint) markXpHintSeen();
  }, [xpHint, markXpHintSeen]);
  const streakUp = !!entry && stats.streak > entry.streakBefore;
  const justCompleted = !!entry && stats.challenge.complete && !stats.challengeClaimed && entry.challengeBefore < stats.challenge.goal;
  const { done, goal } = stats.challenge;

  const snap = async () => {
    try {
      const uri = await takePhoto();
      if (!uri) return;
      setPhoto(uri);
      onPhoto(uri);
      haptics.success();
      toast({ message: 'Looking good! Photo saved.', icon: 'camera' });
    } catch {
      toast({ message: 'Oops, the camera wouldn’t open. Try again?', tone: 'warning' });
    }
  };
  const next = () => {
    if (streakUp) router.replace({ pathname: '/streak', params: justCompleted ? { next: 'challenge' } : {} });
    else if (justCompleted) router.replace('/challenge');
    else onDone();
  };
  const RATINGS: { value: Rating; label: string }[] = [
    { value: 'meh', label: 'Not again' },
    { value: 'yum', label: 'Good' },
    { value: 'amazing', label: 'Loved it' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      <ConfettiBurst count={36} />
      <Animated.ScrollView onScroll={onFinishScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: 40 }} bounces={false}>
        {photo ? <PhotoFrame uri={photo} radius={0} accessibilityLabel="Your photo of the dish" style={{ width, height: Math.round(width * 0.69) }} /> : <PhotoFrame recipe={recipe} hero radius={0} iconSize={56} style={{ width, height: Math.round(width * 0.69) }} />}
        <View style={{ paddingHorizontal: 20, paddingTop: 22 }}>
          <MonoLabel color={night.pink} numberOfLines={1}>{`${recipe.title} · For ${servings}`}</MonoLabel>
          <Animated.View entering={celebrateIn(60, reduceMotion)}>
            <Text style={[t.type.hero, { color: t.colors.label, marginTop: 8, fontSize: 47, lineHeight: 48, paddingRight: 120 }]} accessibilityRole="header" testID="finish-title">
              {'Dinner’s served.'}
            </Text>
          </Animated.View>
          {/* The fox stands on the challenge card, serving the dish. */}
          <View style={{ marginTop: 20 }}>
            <MascotPerch pose={servePoseFor(recipe.title)} size={104} side="top" inset={14} delay={220} entrance="drop" says="finished" sayVars={{ dish: recipe.title, minutes: recipe.minutes, streak: stats.streak, count: stats.mealsCooked }} />
            <PinkCard>
              <MonoLabel color={night.onPink}>{`Week ${stats.week} · Challenge`}</MonoLabel>
              <Text style={[t.type.title2, { color: night.onPink }]} testID="finish-challenge">{noWidow(`${done} of ${goal} dinners. ${TO_GO[Math.max(0, goal - done)] ?? ''}`)}</Text>
              <Segments total={goal} done={done} color={night.onPink} track={night.pinkTrack} height={10} style={{ marginTop: 8 }} />
            </PinkCard>
          </View>
          <StatsRow
            style={{ marginTop: 20 }}
            items={[
              { label: 'Time', value: duration(recipe.minutes), color: night.sky },
              { label: 'Earned', value: `+${gained} XP`, color: night.lilac, count: { to: gained, format: (n) => `+${n} XP`, delay: 350 } },
              { label: 'Cooked', value: `${stats.mealsCooked} ${stats.mealsCooked === 1 ? 'meal' : 'meals'}`, color: night.green, count: { to: stats.mealsCooked, from: Math.max(0, stats.mealsCooked - (entry ? 1 : 0)), format: (n) => `${n} ${n === 1 ? 'meal' : 'meals'}`, delay: 450 } },
            ]}
          />
          {xpHint && (
            <View style={styles2.xpHint} testID="xp-hint">
              <Mascot pose="giggle" size={64} mood="still" />
              <SpeechBubble tail="left" style={{ flex: 1 }}>
                That’s XP! Every dinner earns some. Level up for new titles and stickers.
              </SpeechBubble>
            </View>
          )}
          {/* The small surprise for finishing (Lucky pan XP or a sticker), opened like a gift. */}
          {entry && entry.bonus.kind !== 'tip' && <GiftCard bonus={entry.bonus} />}
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 22, fontSize: 18 }]}>How was it?</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }} accessibilityRole="radiogroup" accessibilityLabel="How it was">
            {RATINGS.map((r) => (
              <PopButton
                key={r.value}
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
                style={{ flex: 1 }}
                faceStyle={{ minHeight: 50, paddingHorizontal: 4 }}
                testID={`rate-${r.value}`}
              >
                <Text style={[t.type.button, { fontSize: 16, color: rating === r.value ? night.pink : t.colors.label }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {r.label}
                </Text>
              </PopButton>
            ))}
          </View>
        </View>
      </Animated.ScrollView>
      <View style={[styles2.finishBar, { paddingBottom: insets.bottom + 12 }]}>
        <PopButton kind="secondary" icon="camera" label={photo ? 'Change photo' : 'Add photo'} onPress={snap} faceStyle={{ paddingHorizontal: 18 }} accessibilityLabel={photo ? 'Change the photo of your plate' : 'Add a photo of your plate'} />
        <PopButton label="Done" onPress={next} style={{ flex: 1 }} testID="finish-done" />
      </View>
      {/* Nothing scrolls up under the clock (the photo starts there, so it appears as you scroll). */}
      <TopFade scrollY={finishY} />
    </View>
  );
}

/** Sticker colors (older names) in the redesign's accents. */
const STICKER_ACCENT = { sunshine: 'saffron', tomato: 'amber', leaf: 'green', sky: 'sky', berry: 'pink', lilac: 'lilac' } as const;

/**
 * The finishing surprise, opened like a gift: about a second after Finished appears, the card pops
 * in (a springy scale with a little wobble) and its icon bursts in just after, with a success
 * haptic at that same moment. Reduce Motion: it simply fades in (the haptic stays).
 */
function GiftCard({ bonus }: { bonus: Extract<Bonus, { kind: 'lucky' | 'sticker' }> }) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const open = useSharedValue(0);
  const tilt = useSharedValue(0);
  const icon = useSharedValue(0);
  const DELAY = 900;
  useEffect(() => {
    const id = setTimeout(() => haptics.success(), DELAY);
    if (reduceMotion) {
      open.set(withDelay(DELAY, withTiming(1, { duration: 220 })));
      icon.set(1);
    } else {
      open.set(withDelay(DELAY, withSpring(1, { duration: 520, dampingRatio: 0.55 })));
      tilt.set(withDelay(DELAY, withSequence(withTiming(-6, { duration: 90 }), withTiming(5, { duration: 110 }), withSpring(0, { duration: 360, dampingRatio: 0.5 }))));
      icon.set(withDelay(DELAY + 140, withSpring(1, { duration: 480, dampingRatio: 0.45 })));
    }
    return () => clearTimeout(id);
  }, [reduceMotion, open, tilt, icon]);
  const card = useAnimatedStyle(() => ({ opacity: Math.min(1, open.get() * 1.6), transform: [{ scale: reduceMotion ? 1 : 0.85 + 0.15 * open.get() }, { rotate: `${tilt.get()}deg` }] }));
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: reduceMotion ? 1 : 0.4 + 0.6 * icon.get() }] }));
  const sticker = bonus.kind === 'sticker' ? stickers.find((x) => x.id === bonus.id) : undefined;
  const accent = bonus.kind === 'lucky' ? 'lilac' : STICKER_ACCENT[sticker?.color ?? 'sunshine'];
  const color = night[accent];
  const tint = night[`${accent}Tint`];
  return (
    <Animated.View style={[styles2.gift, { backgroundColor: night.card, borderColor: tint }, card]} accessible accessibilityRole="alert" accessibilityLabel={bonus.kind === 'lucky' ? `Lucky pan! ${bonus.xp} XP extra` : `New sticker: ${bonus.name}`} testID={`bonus-${bonus.kind}`}>
      <Animated.View style={[styles2.giftIcon, { backgroundColor: tint }, pop]}>
        <Icon name={bonus.kind === 'lucky' ? 'bolt' : (sticker?.icon ?? 'gift')} size={24} color={color} />
      </Animated.View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[t.type.headline, { color: t.colors.label }]}>{bonus.kind === 'lucky' ? 'Lucky pan!' : `New sticker: ${bonus.name}`}</Text>
        <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{bonus.kind === 'lucky' ? `+${bonus.xp} XP extra for this dinner.` : 'It’s in your sticker book.'}</Text>
      </View>
    </Animated.View>
  );
}

const styles2 = StyleSheet.create({
  xpHint: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  gift: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, padding: 14, borderRadius: 16, borderWidth: 2, borderCurve: 'continuous' },
  giftIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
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

/** Step text size by length: up to 120 characters 28, up to 200 24, longer 21 (the page scrolls). */
const stepSize = (text: string) => (text.length <= 120 ? null : text.length <= 200 ? { fontSize: 24, lineHeight: 30 } : { fontSize: 21, lineHeight: 27 });

/** First sentence of a step, short enough for the Lock Screen. */
/** Step text size by length: under 80 characters 28, up to 160 22, longer 19 (the page scrolls). */

const NOTE_KEY = 'pantry-pop-timer-note-seen';

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  headerSide: { width: 48, alignItems: 'flex-start', justifyContent: 'center' },
  headerCenter: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  readyPill: { alignSelf: 'center', minHeight: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 2, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  gatherList: { backgroundColor: pop.white, borderRadius: 16, borderWidth: 2, borderColor: pop.line, overflow: 'hidden', borderCurve: 'continuous' },
  gatherRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8 },
  gatherRowName: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: pop.ink },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 4 },
  progressRow: { paddingHorizontal: 16, paddingVertical: 4 },
  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 20 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 28 },
  // A full 44pt tap area around each 12pt segment.
  segmentTap: { flex: 1, height: 44, marginVertical: -12, justifyContent: 'center' },
  segment: { height: 12, borderRadius: 6, borderWidth: 2, borderColor: pop.line },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  bonusIcon: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  tomorrow: { gap: 12, padding: 12 },
  tomorrowRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tomorrowText: { flex: 1, minWidth: 0 },
  tomorrowThumb: { width: 64, height: 64 },
  drainTrack: { height: 8, borderRadius: 4, backgroundColor: pop.track, overflow: 'hidden', marginVertical: 6 },
  drainFill: { flex: 1, backgroundColor: pop.tomato, transformOrigin: 'left' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 2, borderColor: pop.line, paddingLeft: 12, paddingRight: 4, minHeight: 36 },
  pillMain: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingRight: 8 },
  pillStop: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingTop: 24, paddingBottom: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tileShadow: { position: 'absolute', left: 0, right: 0, top: 5, bottom: 0, borderRadius: 20, backgroundColor: 'transparent' },
  // At least 92 tall; a long name makes the tile (and its row partner) taller instead of being cut.
  // Same height for every tile (room for a 2-line name + the amount), text top-aligned under the circle.
  tile: { flex: 1, height: 116, borderRadius: 16, borderWidth: 2, borderColor: pop.line, padding: 12, justifyContent: 'flex-start', gap: 8, borderCurve: 'continuous' },
  tileEmpty: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: pop.line },
  tileCheck: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: pop.line, backgroundColor: pop.white, alignItems: 'center', justifyContent: 'center' },
  tileName: { fontFamily: fonts.black, fontSize: 17, lineHeight: 21, color: pop.ink },
  tileQty: { fontFamily: fonts.body, fontSize: 14, lineHeight: 18, color: pop.inkMuted },
  stepCard: { paddingHorizontal: 20, paddingTop: 36, paddingBottom: 20, gap: 16 },
  stepFox: { position: 'absolute', top: -40, right: 14 },
  stepBadge: { position: 'absolute', top: -26, left: 18, width: 50, height: 50, borderRadius: 25, borderWidth: 2.5, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.headingSemi, fontSize: 28, lineHeight: 35 },
  // Long steps (over 120 characters) a little smaller; the step area scrolls if it still doesn't fit.
  stepChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tip: { borderWidth: 2, borderStyle: 'dashed', borderColor: pop.line, borderRadius: 18, padding: 14 },
  timerFace: { gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  timerClock: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 46, fontVariant: ['tabular-nums'] },
  timerBtns: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  stopFace: { minHeight: 48, paddingHorizontal: 18 },
  sheetHead: { flexDirection: 'row', alignItems: 'center' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  finish: { paddingHorizontal: 20, gap: 22, alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  finishTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, alignSelf: 'stretch' },
  finishPhoto: { width: 200, height: 200 },
  finishTitle: { fontFamily: fonts.heading, fontSize: 42, lineHeight: 48, textAlign: 'center' },
  rewards: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  reward: { alignItems: 'center', gap: 2, paddingVertical: 14, paddingHorizontal: 10 },
  ratings: { flexDirection: 'row', gap: 10 },
  rating: { minHeight: 48, paddingHorizontal: 8, borderRadius: 16, borderWidth: 2.5, borderColor: pop.line, alignItems: 'center', justifyContent: 'center' },
  ratingText: { fontFamily: fonts.black, fontSize: 16, lineHeight: 21, color: pop.ink, textAlign: 'center' },
  later: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

export default withProfiler('Cook', CookMode);

/* Styles for Get ready and the steps (the redesign). */
const ns = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12 },
  headerSide: { width: 56 },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 6 },
  segment: { height: 4, borderRadius: 2, backgroundColor: night.track, overflow: 'hidden' },
  content: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 32 },
  readyTop: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 14 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10 },
  timerPills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 6 },
  skyPill: { height: 36, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  skyPillText: { fontFamily: fonts.title, fontSize: 16, lineHeight: 20 },
  bigNumber: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  scrollFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
  // Line height above the font size: the tall condensed digits are never clipped (they roll in a box this tall).
  number: { fontFamily: fonts.condensed, fontSize: 88, lineHeight: 100 },
  numberOf: { fontFamily: fonts.condensed, fontSize: 30, lineHeight: 36, marginBottom: 2 },
  inStepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 8 },
  tipCard: { minHeight: 128, borderRadius: 16, borderCurve: 'continuous', padding: 18 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 16, borderCurve: 'continuous', padding: 18, borderWidth: 2 },
  clock: { fontFamily: fonts.mono, fontSize: 44, lineHeight: 52, fontVariant: ['tabular-nums'], marginTop: 2 },
  clockLong: { fontSize: 34, lineHeight: 52 },
  drainTrack: { height: 4, borderRadius: 2, backgroundColor: night.track, overflow: 'hidden', marginTop: 6 },
  drainFill: { height: 4, borderRadius: 2, transformOrigin: 'left' },
  timerExtras: { flexDirection: 'row', gap: 10, marginTop: 10 },
  timerChip: { minHeight: 36, paddingHorizontal: 12, gap: 6 },
  timerButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 8 },
});
