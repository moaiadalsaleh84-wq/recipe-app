import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { withProfiler } from '../../lib/devProfiler';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Text';
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  Easing,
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
import { EASE_CUBIC, enter, uiEase } from '../../motion';
import { scheduleOnRN } from 'react-native-worklets';
import { mainIngredient, rollBonus, type Bonus } from '../../lib/bonus';
import { stickers } from '../../data/stickers';
import { todayIndex, useTonightPick } from '../../lib/tonightPick';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { Lift, PopButton, PopCard } from '../../components/pop';
import { AnimatedNumber, EmptyState, ProgressBar, TextButton } from '../../components/ui';
import type { Ingredient, Rating, Recipe } from '../../data/mock';
import { clock, isReady, secondsLeft, type CookTimer } from '../../lib/cookTimers';
import { haptics } from '../../lib/haptics';
import { takePhoto } from '../../lib/photos';
import { levelFor, streakOf, xpFor } from '../../lib/progress';
import { playSound, playSuccess } from '../../lib/sounds';
import { keepTogether, nb } from '../../lib/text';
import { ingredientsInStep, splitTip, warnStepProblems } from '../../lib/steps';
import { durationLabel, findTimers } from '../../lib/timers';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { mergeSameIngredients } from '../../lib/groceries';
import { useStore } from '../../state/store';
import { useTimers } from '../../state/timers';
import { fonts, night, pop, useTheme } from '../../theme';
import { PhotoFrame } from '../../components/PhotoFrame';
import { Fox, Mascot, MascotPerch, mascotWidth } from '../../components/mascot/Fox';
import { CheckCircle as NightCheck, Divider, MonoLabel, RoundButton, SpeechBubble, TextButton as NightTextButton } from '../../components/night';
import { chefTips } from '../../data/chefTips';

type FinishEntry = { date: string; xpBefore: number; levelBefore: number; bonus: Bonus };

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
  const { units, logCooked, rateCooked, setCookedPhoto, cooked, customRecipes, plan, favorites, fun, claimBonus } = store;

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
          withTiming(dir * (screenW / 0.6), { duration: ms, easing: Easing.out(Easing.quad) }, (done) => {
            if (done) scheduleOnRN(onSwipe, dir < 0 ? 1 : -1);
          }),
        );
      } else {
        // Not far enough: spring back, carrying the finger's speed.
        drag.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityX }));
      }
    },
  });
  // Follows the finger with a little resistance and tilt. Numbers only in here (UI thread).
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateX: drag.get() * 0.6 }, { rotate: `${drag.get() * 0.02}deg` }] }));

  const progressInput = { cooked, customRecipes, plan, favorites, fun, streak: streakOf(cooked.map((c) => c.date)) };

  const go = (p: number) => {
    const next = Math.max(0, Math.min(last, p));
    haptics.select();
    setForward(next >= page);
    // A finished timer doesn't follow you to the next step. Running ones keep counting.
    for (const tm of timers) if (tm.status === 'ringing' || tm.status === 'done') stop(tm.id);
    // Finishing logs the meal once: streak, XP and history update right away.
    if (next === last && !entry) {
      const xpBefore = xpFor(progressInput);
      const date = logCooked(recipe.id, servings);
      // The one small surprise for finishing (see lib/bonus.ts): a tip, double XP, or a new sticker.
      const bonus = rollBonus(recipe, fun.stickers ?? [], Math.random(), Math.random());
      if (bonus.kind === 'lucky') claimBonus({ xp: bonus.xp });
      if (bonus.kind === 'sticker') claimBonus({ sticker: bonus.id });
      setEntry({ date, xpBefore, levelBefore: levelFor(xpBefore).level, bonus });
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
    if (gathered[key]) return;
    // Set out: a soft tick. The last one: a small "ready" moment (a chime and a success buzz).
    if (gatherTiles.every((g) => next[g.key])) {
      haptics.success();
      playSound('celebrate');
    } else playSound('tick');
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
  const stepTimers = !onStep ? [] : meta ? (meta.timerSeconds ? [{ label: durationLabel(meta.timerSeconds), seconds: meta.timerSeconds }] : []) : uniqueTimers(findTimers(stepText));
  const timerFor = (label: string) => timers.find((tm) => tm.recipeId === recipe.id && tm.step === page && tm.label === label);
  // This recipe's timers from other steps float as small pills, so you never lose them. Timers
  // from other recipes don't show here.
  const floating = timers.filter((tm) => tm.recipeId === recipe.id && !(tm.step === page && stepTimers.some((s) => s.label === tm.label)));

  useEffect(() => {
    swipeTo.current = (dir) => {
      if (onStep) go(page + dir);
    };
  });

  // The oven, if the recipe uses one: Get ready offers to preheat it first.
  const preheat = useMemo(() => preheatOf(steps, units), [steps, units]);
  const preheatTimer = preheat ? timers.find((tm) => tm.recipeId === recipe.id && tm.label === PREHEAT_LABEL) : undefined;
  // A chef's tip for the step: the recipe's own ("Tip: …"), or one general tip on the middle step.
  const chefTip = tip ?? (onStep && page === Math.ceil(steps.length / 2) ? generalTip(recipe) : null);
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
          recipeTitle={recipe.title}
          recipe={recipe}
          servings={servings}
          entry={entry}
          progressInput={progressInput}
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
                <Pressable key={i} onPress={() => go(i + 1)} hitSlop={{ top: 12, bottom: 12 }} accessibilityLabel={`Go to step ${i + 1}${i + 1 < page ? ', done' : i + 1 === page ? ', current' : ''}`} style={{ flex: 1 }}>
                  <StepSegment on={i < page} />
                </Pressable>
              ))}
            </View>
          )}

          <View style={{ flex: 1 }}>
            <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={ns.content}>
              {page === 0 && (
                <Animated.View key="gather" entering={uiEase((forward ? FadeInRight : FadeInLeft).duration(240))}>
                  <View style={ns.readyTop}>
                    <Text style={[t.type.hero, { color: t.colors.label }]} accessibilityRole="header">
                      Before you start
                    </Text>
                    <SpeechBubble tail="right" tailAt={0.5} style={{ marginTop: 14, marginRight: 104 }}>
                      {allOut ? 'All here. Let’s cook!' : 'Put it all on the counter first. Future you will say thanks.'}
                    </SpeechBubble>
                    <Mascot pose={allOut ? 'celebration' : 'cooking'} size={140} style={ns.readyFox} testID="gather-fox" />
                  </View>
                  <View style={{ marginTop: 22 }}>
                    {preheat && (
                      <View>
                        <Divider />
                        <View style={ns.readyRow}>
                          <NightCheck checked={!!preheatTimer} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[t.type.item, { color: t.colors.label }]}>{`Preheat oven to\u00A0${preheat.temp}`}</Text>
                            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{`Takes about ${PREHEAT_SECONDS / 60} min, so do it now`}</Text>
                          </View>
                          <Pressable
                            onPress={() =>
                              preheatTimer
                                ? preheatTimer.status === 'running'
                                  ? pause(preheatTimer.id)
                                  : resume(preheatTimer.id)
                                : start({ label: PREHEAT_LABEL, total: PREHEAT_SECONDS, recipeId: recipe.id, recipeTitle: recipe.title, step: preheat.step, stepText: shortStep(steps[preheat.step - 1] ?? '') })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={preheatTimer ? `Oven timer, ${clock(secondsLeft(preheatTimer, now))} left` : `Start a ${PREHEAT_SECONDS / 60} minute oven timer`}
                            style={[ns.skyPill, { backgroundColor: night.skyTint }]}
                            testID="preheat-start"
                          >
                            <Text style={[ns.skyPillText, { color: night.sky }]}>{preheatTimer ? clock(secondsLeft(preheatTimer, now)) : `Start ${clock(PREHEAT_SECONDS)}`}</Text>
                          </Pressable>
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
                          <Pressable onPress={() => toggleGathered(key)} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={qty ? `${qty} ${name}` : name} style={ns.readyRow}>
                            <NightCheck checked={on} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text style={[t.type.item, { color: on ? t.colors.secondaryLabel : t.colors.label }]}>{name}</Text>
                              {note ? <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{note}</Text> : null}
                            </View>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                  <NightTextButton label={allOut ? 'Untick all' : 'I’ve got everything'} onPress={gatherAll} style={{ marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 0 }} />
                </Animated.View>
              )}

              {onStep && (
                <Animated.View key={page} entering={uiEase((forward ? FadeInRight : FadeInLeft).duration(240))}>
                  {/* Swipe the step: left = next, right = previous (as well as the buttons). */}
                  <GestureDetector gesture={swipe}>
                    <Animated.View style={reduceMotion ? undefined : dragStyle}>
                      <View style={ns.bigNumber} accessibilityElementsHidden>
                        <Text style={[ns.number, { color: night.pink }]}>{String(page).padStart(2, '0')}</Text>
                        <Text style={[ns.numberOf, { color: t.colors.secondaryLabel }]}>{`/ ${String(steps.length).padStart(2, '0')}`}</Text>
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
                            <Pressable onPress={() => setUsed((u) => ({ ...u, [ing.id]: !u[ing.id] }))} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}${on ? ', used' : ''}`} style={ns.inStepRow}>
                              <Text style={[t.type.item, { color: on ? t.colors.tertiaryLabel : t.colors.label, flex: 1 }]}>{name}</Text>
                              <Text style={[t.type.mono, { color: on ? t.colors.tertiaryLabel : t.colors.label, fontSize: 16 }]}>{qty}</Text>
                            </Pressable>
                          </View>
                        );
                      })}
                      <Divider />
                    </View>
                  )}

                  {chefTip && <ChefTip tip={chefTip} />}

                  <View style={{ gap: 12, marginTop: 24 }}>
                    {stepTimers.map((st, i) => timerCard(timerFor(st.label), st.seconds, st.label, st.label, i === 0, true))}
                    {floating.map((tm) => timerCard(tm, tm.total, tm.label, tm.id, false, false))}
                  </View>
                </Animated.View>
              )}
            </ScrollView>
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
                  <Pressable onPress={() => toggleGathered(key)} accessibilityRole="checkbox" aria-checked={!!gathered[key]} accessibilityLabel={amountOf(ing)} style={ns.sheetRow}>
                    <NightCheck checked={!!gathered[key]} />
                    <Text style={[t.type.item, { color: gathered[key] ? t.colors.secondaryLabel : t.colors.label, flex: 1 }]}>{amountOf(ing)}</Text>
                  </Pressable>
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

const PREHEAT_LABEL = 'Oven preheat';
const PREHEAT_SECONDS = 12 * 60;

/** The first step that uses the oven, with its temperature in your units ("250 °C"). */
function preheatOf(steps: string[], units: 'metric' | 'us'): { step: number; temp: string } | null {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (!/preheat|oven/i.test(s)) continue;
    const c = s.match(/(\d{2,3})\s*°\s*C/i);
    const f = s.match(/(\d{3})\s*°\s*F/i);
    if (!c && !f) continue;
    // A non-breaking space keeps "°C" with its number.
    const temp = units === 'us' ? (f ? `${f[1]}\u00A0°F` : `${Math.round((Number(c![1]) * 9) / 5 + 32)}\u00A0°F`) : c ? `${c[1]}\u00A0°C` : `${Math.round(((Number(f![1]) - 32) * 5) / 9)}\u00A0°C`;
    return { step: i + 1, temp };
  }
  return null;
}

/** One general chef's tip for the recipe's main ingredient (the same one every time). */
function generalTip(recipe: Recipe) {
  const key = mainIngredient(recipe);
  const pool = chefTips.filter((x) => x.key === key);
  const list = pool.length ? pool : chefTips.filter((x) => x.key === 'any');
  return list.length ? list[recipe.id.length % list.length].tip : null;
}

/** A thin step segment that fills pink (fades in, 200 ms). */
function StepSegment({ on }: { on: boolean }) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(reduceMotion ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 200, easing: EASE_CUBIC }));
  }, [on, reduceMotion, v]);
  const fill = useAnimatedStyle(() => ({ opacity: v.get() }));
  return (
    <View style={ns.segment}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: night.pink, borderRadius: 2 }, fill]} />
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
      <MascotPerch pose="chefpeek" size={fox} side="left" inset={12} popIn={false} />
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
 * It never starts on its own. A timer from another step says which ("Oven preheat · from step 1").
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
  const title = !here && tm ? (tm.step === step ? tm.label : `${tm.label} · from step ${tm.step}`) : `${durationLabel(seconds)} timer`;
  const main = !tm ? onStart : done ? onStop : running ? onPause : onResume;
  const icon = done ? 'close' : running ? 'pause' : 'play';
  return (
    <Animated.View entering={FadeIn} layout={LinearTransition} style={[ns.timer, { backgroundColor: ringing ? night.pinkTint : night.card, borderColor: ringing ? night.pink : 'transparent' }]} testID={first ? 'timer-card' : undefined}>
      <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityRole={ringing ? 'alert' : undefined} accessibilityLabel={`${label} timer. ${done ? 'Time’s up' : `${clock(left)} left`}`}>
        <MonoLabel color={ringing ? night.pink : night.sky} numberOfLines={1}>
          {ringing ? `Time’s up · ${title}` : title}
        </MonoLabel>
        <Text style={[ns.clock, { color: t.colors.label }]} testID={first ? (done ? 'timer-done' : 'timer-display') : undefined}>
          {done ? '0:00' : clock(left)}
        </Text>
        <View style={ns.drainTrack}>
          <Animated.View style={[ns.drainFill, { backgroundColor: ringing ? night.pink : night.sky }, drainStyle]} />
        </View>
        {tm && !ready && !running && (
          <View style={ns.timerExtras}>
            {!done && <NightTextButton label="Reset" onPress={onReset} style={ns.timerLink} />}
            <NightTextButton label="+1 min" onPress={onAddMinute} style={ns.timerLink} />
          </View>
        )}
      </View>
      <Pressable
        onPress={() => {
          haptics.select();
          main();
        }}
        accessibilityRole="button"
        accessibilityLabel={done ? 'Stop timer' : running ? 'Pause timer' : ready ? `Start a ${durationLabel(seconds)} timer` : 'Resume timer'}
        style={({ pressed }) => [ns.timerButton, { backgroundColor: night.cream, opacity: pressed ? 0.8 : 1 }]}
        testID={first ? 'timer-main' : undefined}
      >
        <Icon name={icon} size={22} color={night.onBright} />
      </Pressable>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Finish                                                               */
/* ------------------------------------------------------------------ */

type ProgressInput = Parameters<typeof xpFor>[0];

/**
 * The best moment in the app: sunshine, a little confetti, the dish in a circle, your streak and
 * XP, how it tasted, and a photo of your plate. Everything is saved with the cooking-history entry.
 */
function Finish({
  recipe,
  recipeTitle,
  servings,
  entry,
  progressInput,
  onRate,
  onPhoto,
  onDone,
}: {
  recipe: NonNullable<ReturnType<ReturnType<typeof useStore>['getRecipe']>>;
  recipeTitle: string;
  servings: number;
  entry: FinishEntry | null;
  progressInput: ProgressInput;
  onRate: (r: Rating) => void;
  onPhoto: (uri: string) => void;
  onDone: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [rating, setRating] = useState<Rating | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const { setMeal } = useStore();
  const { tomorrow: tomorrowPick, picks } = useTonightPick();
  // Tomorrow's idea, never the dish you just made.
  const tomorrow = [tomorrowPick, ...picks].find((p) => p && p.recipe.id !== recipe.id);
  const tomorrowIndex = (todayIndex() + 1) % 7;
  const [planned, setPlanned] = useState(false);
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    haptics.success();
    playSuccess();
  }, []);

  const reduceMotion = useReducedMotion();
  const streak = progressInput.streak;
  // Did this cook make the streak go up? (The first meal of the day does.) Then the flame flares once.
  const streakBefore = streakOf(progressInput.cooked.filter((c) => c.date !== entry?.date).map((c) => c.date));
  const streakUp = streak > streakBefore;
  const xpNow = xpFor(progressInput);
  const lvl = levelFor(xpNow);
  const gained = entry ? Math.max(0, xpNow - entry.xpBefore) : 0;
  const leveledUp = !!entry && lvl.level > entry.levelBefore;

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

  const RATINGS: { value: Rating; label: string }[] = [
    { value: 'meh', label: 'Meh' },
    { value: 'yum', label: 'Good' },
    { value: 'amazing', label: 'Loved it' },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ConfettiBurst count={36} />
      <ScrollView contentContainerStyle={[styles.finish, { paddingTop: Math.max(insets.top, 16) + 28, paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        {/* The photo fades in and settles (rises 8pt), then the cards slide up one after another. */}
        <Animated.View entering={enter(0, reduceMotion)} style={styles.finishTop}>
          {/* The dish in a 200pt circle, centered: the frame carries the border and clips; the photo is
              3pt smaller all round. With the character on, it says "Chef's kiss!" beside it. */}
          <Lift radius={100}>
            {photo ? (
              <PhotoFrame uri={photo} radius={100} accessibilityLabel="Your photo of the dish" style={styles.finishPhoto} />
            ) : (
              <PhotoFrame recipe={recipe} iconSize={56} radius={100} square style={styles.finishPhoto} />
            )}
          </Lift>
          {/* The fox cheers the finished dish. */}
          <Fox pose="cheer" size={112} style={{ alignSelf: 'center', marginTop: 8 }} />
        </Animated.View>

        <Animated.View entering={enter(1, reduceMotion)} style={{ alignItems: 'center', gap: 6 }}>
          <Text style={[styles.finishTitle, { color: pop.ink }]} accessibilityRole="header">
            You made it!
          </Text>
          <Text style={[t.type.body, t.noWidows.style, { color: pop.ink, textAlign: 'center' }]} {...t.noWidows.props} testID="finish-sub">
            {recipeTitle} for {servings}.
          </Text>
        </Animated.View>

        {/* Rewards: your streak and XP, from the app's real progress */}
        <View style={styles.rewards}>
          <Animated.View entering={enter(3, reduceMotion)} style={{ flex: 1 }}>
          <PopCard style={{ flex: 1 }} contentStyle={[styles.reward, { flexGrow: 1 }]}>
            <Flare active={streakUp}>
              <Icon name="flameFill" size={26} color={pop.tomato} />
            </Flare>
            <AnimatedNumber value={streak} suffix={streak === 1 ? '\u00A0day' : '\u00A0days'} style={[t.type.title2, { color: pop.ink }]} testID="finish-streak" />
            <Text style={[t.type.caption1, { color: pop.inkMuted }]}>cooking streak</Text>
          </PopCard>
          </Animated.View>
          <Animated.View entering={enter(4, reduceMotion)} style={{ flex: 1 }}>
          {/* What actually happened this cook: XP earned, and how close the next level is. Only a
              level-up from this cook turns the card into "unlocked!". */}
          <PopCard style={{ flex: 1 }} color={leveledUp ? pop.lilac : pop.white} contentStyle={[styles.reward, { flexGrow: 1 }]}>
            <Icon name={leveledUp ? 'crown' : 'bolt'} size={26} color={pop.ink} weight="bold" />
            {leveledUp ? (
              <Text style={[t.type.title2, { color: pop.ink, textAlign: 'center' }]} testID="finish-xp">{`LEVEL\u00A0${lvl.level}`}</Text>
            ) : (
              <AnimatedNumber value={gained} prefix="+" suffix={'\u00A0XP'} style={[t.type.title2, { color: pop.ink, textAlign: 'center' }]} testID="finish-xp" />
            )}
            {leveledUp ? (
              <Text style={[t.type.caption1, { color: pop.ink, textAlign: 'center' }]}>{`${lvl.title.replace(/ /g, '\u00A0')}\u00A0— unlocked!`}</Text>
            ) : (
              <View style={{ alignSelf: 'stretch', gap: 4 }}>
                <ProgressBar value={lvl.progress} color={pop.lilac} height={8} label="Progress to the next level" />
                <Text style={[t.type.caption1, { color: pop.inkMuted, textAlign: 'center' }]}>{lvl.next ? `${nb(lvl.toNext, 'XP')} to ${lvl.next.title}` : 'Top level'}</Text>
              </View>
            )}
          </PopCard>
          </Animated.View>
        </View>

        {/* The surprise: a chef tip, Lucky pan (double XP) or a new sticker. */}
        {entry && (
          <Animated.View entering={enter(5, reduceMotion)} style={{ alignSelf: 'stretch' }}>
            <BonusCard bonus={entry.bonus} />
          </Animated.View>
        )}

        {/* How'd it taste? Saved with this meal in your history. */}
        <Animated.View entering={enter(5, reduceMotion)} style={{ gap: 10, alignSelf: 'stretch' }}>
          <Text style={[t.type.title3, { color: pop.ink, textAlign: 'center' }]}>How’d it taste?</Text>
          <View style={styles.ratings} accessibilityRole="radiogroup" accessibilityLabel="How it tasted">
            {RATINGS.map((r) => (
              <RatingButton
                key={r.value}
                label={r.label}
                selected={rating === r.value}
                onPress={() => {
                  setRating(r.value);
                  onRate(r.value);
                }}
              />
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={enter(6, reduceMotion)} style={{ gap: 6, alignSelf: 'stretch' }}>
          <PopButton label={photo ? 'Change photo' : 'Snap your plate'} icon="camera" color={pop.ink} textColor={pop.white} onPress={snap} accessibilityLabel={photo ? 'Change the photo of your plate' : 'Snap a photo of your plate'} />
          <TextButton label={rating || photo ? 'Done' : 'Maybe later'} onPress={onDone} accessibilityLabel={rating || photo ? 'Done, back to Home' : 'Maybe later, back to Home'} color={pop.ink} style={styles.later} testID="finish-done" />
        </Animated.View>

        {/* Never a dead end: tomorrow's idea, one tap to put it in the plan. */}
        {tomorrow && (
          <Animated.View entering={enter(7, reduceMotion)} style={{ alignSelf: 'stretch' }}>
            <PopCard color={pop.white} radius={20} contentStyle={styles.tomorrow} testID="finish-tomorrow">
              {/* Photo and name share the first row (the name gets all the room left); the button
                  has its own full-width row, so it can never squeeze the name. */}
              <View style={styles.tomorrowRow}>
                <PhotoFrame recipe={tomorrow.recipe} radius={14} iconSize={20} square style={styles.tomorrowThumb} />
                <View style={styles.tomorrowText}>
                  <Text style={[t.type.caption1, { color: pop.inkMuted }]}>Tomorrow</Text>
                  <Text style={[t.type.headline, { color: pop.ink }]} numberOfLines={3}>
                    {tomorrow.recipe.title}
                  </Text>
                </View>
              </View>
              <PopButton
                label={planned ? 'Planned' : 'Add to plan'}
                icon={planned ? 'check' : 'calendar'}
                size="small"
                color={planned ? pop.leaf : pop.sunshine}
                disabled={planned}
                onPress={() => {
                  setMeal(tomorrowIndex, 'Dinner', tomorrow.recipe.id);
                  setPlanned(true);
                  toast({ message: `${tomorrow.recipe.title} is in tomorrow’s plan`, icon: 'calendar' });
                }}
                testID="finish-add-tomorrow"
                style={{ alignSelf: 'stretch' }}
              />
            </PopCard>
          </Animated.View>
        )}
      </ScrollView>
      {/* The status bar keeps the screen's color: scrolled content slides under it, not over the clock. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: pop.sunshineTint }} />
    </View>
  );
}

/** One of three equal rating buttons. Selected: berry, pressed in (no shadow). */
function RatingButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Lift radius={16} offset={3} pressed={selected} style={{ flex: 1 }}>
      <Pressable
        onPress={() => {
          haptics.select();
          onPress();
        }}
        accessibilityRole="radio"
        aria-checked={selected}
        accessibilityLabel={label}
        style={[styles.rating, { backgroundColor: selected ? pop.berry : pop.white }, selected && { transform: [{ translateY: 3 }] }]}
      >
        <Text style={styles.ratingText}>{label}</Text>
      </Pressable>
    </Lift>
  );
}

/** Six little shapes in the app's colors, each with an ink outline. They drop in once; still with Reduce Motion. */
// Only at the left and right edges, beside the 200pt photo and above the title, so they never
// cover either.
/** The after-cook surprise. Gold for Lucky pan, a sticker for a new sticker, white for a chef tip. */
function BonusCard({ bonus }: { bonus: Bonus }) {
  const t = useTheme();
  if (bonus.kind === 'lucky') {
    return (
      <PopCard color={pop.white} radius={16} contentStyle={styles.bonus} testID="bonus-lucky">
        <View style={[styles.bonusIcon, { backgroundColor: pop.white }]}>
          <Icon name="pot" size={22} color={pop.ink} weight="bold" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[t.type.headline, { color: pop.ink }]}>Lucky pan! Double XP</Text>
          <Text style={[t.type.subhead, { color: pop.ink }]}>{`+${nb(bonus.xp, 'XP')} extra for this cook.`}</Text>
        </View>
      </PopCard>
    );
  }
  if (bonus.kind === 'sticker') {
    const s = stickers.find((x) => x.id === bonus.id);
    return (
      <PopCard color={pop.lilacTint} radius={20} contentStyle={styles.bonus} testID="bonus-sticker">
        <View style={[styles.bonusIcon, { backgroundColor: s ? pop[s.color] : pop.sunshine }]}>
          <Icon name={s?.icon ?? 'gift'} size={22} color={pop.ink} weight="bold" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[t.type.headline, { color: pop.ink }]}>New sticker: {bonus.name}!</Text>
          <Text style={[t.type.subhead, { color: pop.ink }]}>It’s in your Sticker book on the You tab.</Text>
        </View>
      </PopCard>
    );
  }
  return (
    <PopCard color={pop.skyTint} radius={20} contentStyle={styles.bonus} testID="bonus-tip">
      <View style={[styles.bonusIcon, { backgroundColor: pop.white }]}>
        <Icon name="bulb" size={20} color={pop.ink} weight="bold" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[t.type.headline, { color: pop.ink }]}>Chef tip</Text>
        <Text style={[t.type.subhead, { color: pop.ink }]}>{bonus.tip}</Text>
      </View>
    </PopCard>
  );
}


/** The streak flame when the streak goes up: rises 4pt and settles back, once (no scaling). */
function Flare({ active, children }: { active: boolean; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (active && !reduceMotion) p.set(withDelay(500, withSequence(withTiming(1, { duration: 160, easing: EASE_CUBIC }), withTiming(0, { duration: 260, easing: EASE_CUBIC }))));
  }, [active, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: p.get() * -4 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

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
  readyTop: { minHeight: 150 },
  readyFox: { position: 'absolute', right: -14, top: -14 },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10 },
  skyPill: { height: 36, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  skyPillText: { fontFamily: fonts.title, fontSize: 16, lineHeight: 20 },
  bigNumber: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  number: { fontFamily: fonts.condensed, fontSize: 88, lineHeight: 88 },
  numberOf: { fontFamily: fonts.condensed, fontSize: 30, lineHeight: 36, marginBottom: 2 },
  inStepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 8 },
  tipCard: { minHeight: 128, borderRadius: 16, borderCurve: 'continuous', padding: 18 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 16, borderCurve: 'continuous', padding: 18, borderWidth: 2 },
  clock: { fontFamily: fonts.mono, fontSize: 44, lineHeight: 52, fontVariant: ['tabular-nums'], marginTop: 2 },
  drainTrack: { height: 4, borderRadius: 2, backgroundColor: night.track, overflow: 'hidden', marginTop: 6 },
  drainFill: { height: 4, borderRadius: 2, transformOrigin: 'left' },
  timerExtras: { flexDirection: 'row', marginTop: 6 },
  timerLink: { alignSelf: 'flex-start', paddingHorizontal: 0, paddingVertical: 4, marginRight: 14 },
  timerButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 8 },
});
