import { IconButton } from '../../components/ui/IconButton';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { withProfiler } from '../../lib/devProfiler';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { CommonActions } from 'expo-router/react-navigation';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Text';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar, useBottomBar } from '../../components/BottomBar';
import { ConfettiBurst } from '../../components/ConfettiBurst';
import { EASE_CUBIC, EASE_OUT, celebrateIn, duration as motionDuration, reducedFade, springs } from '../../motion';
import { mainIngredient, rollBonus } from '../../lib/bonus';
import { Medallion } from '../../components/Medallion';
import { Icon, type IconName } from '../../components/Icon';
import { useToast } from '../../components/ui/Toast';
import { EmptyState } from '../../components/ui';
import type { Ingredient, Rating, Recipe } from '../../data/mock';
import { clock, findTimer, isReady, secondsLeft, type CookTimer } from '../../lib/cookTimers';
import { haptics } from '../../lib/haptics';
import { takePhoto } from '../../lib/photos';
import { playSuccess } from '../../lib/sounds';
import { duration, keepTogether } from '../../lib/text';
import { highlight } from '../../lib/highlight';
import { tipsForSteps } from '../../lib/chefTip';
import { servedTitle } from '../../lib/servedTitle';
import { ingredientsInStep, warnStepProblems } from '../../lib/steps';
import { durationLabel, findTimers } from '../../lib/timers';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { sectionTiles } from '../../lib/ingredientSections';
import { useStore } from '../../state/store';
import { useTimers } from '../../state/timers';
import { alpha, layout, onButter, radii, roles, typography, useTheme } from '../../theme';
import { PhotoFrame } from '../../components/PhotoFrame';
import { Mascot } from '../../components/mascot/Fox';
import { FadeUp, FloatHeart } from '../../components/Feel';
import { Block } from '../../components/ui/Block';
import { FoodIcon } from '../../components/FoodIcon';
import { StepText } from '../../components/StepText';
import { CountUp, PopIn } from '../../components/night';
import { StepPager } from '../../components/StepPager';
import { useStats } from '../../state/stats';
import { prefetchHero } from '../../lib/prefetch';
import { streakSticker } from '../../data/stickers';
import { BADGES } from '../../lib/progress';
import { PressableScale } from '../../components/ui/PressableScale';
import { Button } from '../../components/ui/Button';
import { Ring } from '../../components/ui/Ring';
import { Chip } from '../../components/ui/Chip';
import { clearGathered, setGathered, toggleGathered as toggleGatheredIn, useGathered } from '../../state/cookSession';
import { forgetFinish, handedFinish, handFinish, rememberFinish, type FinishEntry } from '../../state/finishReturn';

function CookMode() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; servings?: string; step?: string; finish?: string }>();
  const { getRecipe, profile } = useStore();
  const recipe = getRecipe(params.id);
  if (!recipe) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.c.bg }}>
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
  const { height } = useWindowDimensions();
  const store = useStore();
  const { units, logCooked, rateCooked, setCookedPhoto, fun, claimBonus } = store;

  // Opened from another recipe's timer pill: straight to that timer's step.
  const [page, setPage] = useState(() => (finished ? recipe.steps.length + 1 : Math.min(Math.max(0, startStep), recipe.steps.length))); // 0 = get ready, 1..n = steps, n+1 = finish
  // Kept for the whole cook: going back never resets what you've set out.
  // Shared with the "All ingredients" sheet (state/cookSession); cleared when Cook mode closes.
  const gathered = useGathered(recipe.id);
  useEffect(() => () => clearGathered(recipe.id), [recipe.id]);
  // The cooking-history entry made when you finish, and your XP and level just before it.
  const [entry, setEntry] = useState<FinishEntry | null>(finished ?? null);
  // Timers live app-wide (src/state/timers.tsx): they keep going outside Cook Mode and ring when the app is closed.
  const { timers, now, start, pause, resume, reset, stop, addTime, clearIdle } = useTimers();
  // Closing Cook mode forgets paused and finished timers, so they never turn up in the next cook.
  useEffect(() => () => clearIdle(recipe.id), [recipe.id, clearIdle]);

  // Dinner's served opens with this photo: ready long before.
  useEffect(() => prefetchHero(recipe), [recipe]);
  const steps = recipe.steps;
  const last = steps.length + 1;

  // In development: point out recipe text Cook Mode can't link to its ingredients.
  useEffect(() => {
    // Checked recipes list step ingredients by id, so the text-matching warnings don't apply.
    if (recipe && recipe.source !== 'pantry-pop') warnStepProblems(recipe.title, recipe.steps, recipe.ingredients);
  }, [recipe]);

  // One source for XP, the streak and the challenge (cooked dinners, leftovers and freezes).
  const stats = useStats();

  const go = (p: number) => {
    const next = Math.max(0, Math.min(last, p));
    haptics.select();
    // A finished timer doesn't follow you to the next step. Running ones keep counting.
    for (const tm of timers) if (tm.status === 'ringing' || tm.status === 'done') stop(tm.id);
    // Finishing logs the meal once: streak, XP and history update right away.
    if (next === last && !entry) {
      const before = { xpBefore: stats.xp, streakBefore: stats.streak, levelBefore: stats.level.level, badgesBefore: fun.badges };
      const date = logCooked(recipe.id, servings);
      // The one small surprise for finishing (see lib/bonus.ts): a tip, double XP, or a new sticker.
      const bonus = surpriseFor(recipe, fun.stickers ?? []);
      if (bonus.kind === 'lucky') claimBonus({ xp: bonus.xp });
      if (bonus.kind === 'sticker') claimBonus({ sticker: bonus.id });
      setEntry({ date, ...before, bonus });
    }
    setPage(next);
  };

  const startTimer = (step: number, label: string, seconds: number, slot: string) => {
    start({ label, slot, total: seconds, recipeId: recipe.id, recipeTitle: recipe.title, step, stepText: shortStep(steps[step - 1] ?? '') });
    haptics.success();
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
  // Under the recipe's own parts ("Marinade", "Glaze"), if it has them. The same ingredient listed twice in
  // one part is one thing to set out: one tile with the total. The steps keep both lines.
  const gatherParts = useMemo(() => sectionTiles(recipe.ingredients, recipe.stepMeta), [recipe.ingredients, recipe.stepMeta]);
  const gatherTiles = gatherParts.flatMap((p) => p.tiles);
  // Got it: a soft tick. The last one: a small "ready" moment (a chime and a success buzz).
  const toggleGathered = (key: string) => toggleGatheredIn(recipe.id, key, gatherTiles.map((g) => g.key));
  // Ingredient pills ticked off as they go in the pan (any step).
  const [used, setUsed] = useState<Record<string, boolean>>({});
  // "I've got everything": ticks every chip and goes to the first step.
  const gotEverything = () => {
    setGathered(recipe.id, Object.fromEntries(gatherTiles.map((g) => [g.key, true])));
    haptics.success();
    go(1);
  };

  const onStep = page >= 1 && page <= steps.length;
  const bar = useBottomBar();
  // Each step's text and its chef's tip: the recipe's own ("Tip: …"), or one general tip on the step
  // it's really about. Never the same one twice. Checked recipe text already gives °C and °F: shown exactly as written.
  const stepTexts = useMemo(() => (recipe.source === 'pantry-pop' ? steps : steps.map((s) => convertStepText(s, units))), [recipe.source, steps, units]);
  const tips = useMemo(() => tipsForSteps(stepTexts, mainIngredient(recipe)), [recipe, stepTexts]);
  // The oven, if the recipe uses one: Gather offers to preheat it first, for as long as the
  // recipe says (one number everywhere).
  const preheat = useMemo(() => preheatOf(steps, units, recipe.stepMeta), [steps, units, recipe.stepMeta]);
  // Checked recipe data lists each step's ingredients and timer itself (its step text has no amounts,
  // on purpose); older recipes find them in the step text.
  const ingredientsFor = (step: number) => {
    const meta = recipe.stepMeta?.[step - 1];
    return meta ? meta.ingredientIds.map((id) => recipe.ingredients.find((i) => i.id === id)).filter((i): i is Ingredient => !!i) : ingredientsInStep(steps[step - 1], recipe.ingredients);
  };
  const timersFor = (step: number) => {
    const meta = recipe.stepMeta?.[step - 1];
    const text = stepTexts[step - 1];
    const all = meta ? (meta.timerSeconds ? [{ label: durationLabel(meta.timerSeconds), seconds: meta.timerSeconds }] : []) : uniqueTimers(findTimers(text));
    // The step that turns the oven on doesn't get a second, different preheat timer: the one from
    // Gather is the preheat (it floats here once started).
    return preheat && step === preheat.step && /preheat|oven/i.test(text) ? all.filter((x) => x.seconds !== preheat.seconds) : all;
  };
  // Each timer has its own state: this recipe + its step + which timer of the step.
  const timerAt = (step: number, slot: number, seconds: number) => findTimer(timers, { recipeId: recipe.id, step, slot: String(slot), seconds });
  // A step shows cards for its own timers only. This recipe's timers that are going (or ringing)
  // anywhere else float as small pills at the top ("Step 2 · 2:41"); tap one to go to its step.
  // Timers from other recipes don't show here.
  const here = onStep ? timersFor(page).map((x, i) => timerAt(page, i, x.seconds)?.id) : [];
  const elsewhere = onStep ? timers.filter((tm) => tm.recipeId === recipe.id && (tm.status === 'running' || tm.status === 'ringing') && !here.includes(tm.id)) : [];

  const preheatTimer = preheat ? timers.find((tm) => tm.recipeId === recipe.id && tm.label === PREHEAT_LABEL) : undefined;
  /** A step's timers: one big ring, or smaller ones side by side. */
  const timersOf = (step: number, list: { label: string; seconds: number }[]) => (
    <View style={ns.rings}>
      {list.map(({ label, seconds }, slot) => {
        const tm = timerAt(step, slot, seconds);
        return (
          <TimerRing
            key={slot}
            label={label}
            seconds={seconds}
            timer={tm}
            now={now}
            size={list.length > 1 || height < SHORT_PHONE ? RING_SMALL : RING}
            named={list.length > 1}
            first={slot === 0 && step === page}
            onStart={() => startTimer(step, label, seconds, String(slot))}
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
      })}
    </View>
  );

  /** One step: its text with the amounts and times in orange, what goes in, its tip, and its timer under them. */
  const stepPage = (step: number) => {
    const { main, tip } = tips[step - 1];
    const inStep = ingredientsFor(step);
    const stepTimers = timersFor(step);
    return (
      <StepPage bottom={bar.height} active={step === page} timer={stepTimers.length > 0 ? timersOf(step, stepTimers) : null}>
        <StepText
          text={keepTogether(main)}
          ingredients={recipe.ingredients}
          amountOf={(ing) => {
            const { name, qty } = partsOf(ing);
            return `${qty} ${name}`.trim();
          }}
          onButter
          plain={(words) => highlight(words).map((piece, i) => (piece.on ? <Text key={i} style={{ color: roles.brandPressed }}>{piece.text}</Text> : piece.text))}
          style={[t.type.step, t.noWidows.style, { color: onButter.ink }]}
          testID={step === page ? 'cook-step' : undefined}
          accessibilityRole="header"
          {...t.noWidows.props}
        />

        {inStep.length > 0 && (
          <View style={ns.chips} testID={step === page ? 'in-step' : undefined}>
            {inStep.map((ing) => {
              const { name, qty } = partsOf(ing);
              const on = !!used[ing.id];
              return (
                // Tap one once it's in the pan: it dims (tap again to undo).
                <PressableScale key={ing.id} onPress={() => setUsed((u) => ({ ...u, [ing.id]: !u[ing.id] }))} haptic="tap" hitSlop={4} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}${on ? ', used' : ''}`} style={[ns.chip, on && { opacity: 0.4 }]}>
                  <FoodIcon name={name} aisle={ing.aisle} size={22} />
                  <Text style={[t.type.callout, { color: onButter.ink, flexShrink: 1 }]} numberOfLines={1}>
                    {name}
                  </Text>
                  {qty ? <Text style={[t.type.amount, { color: onButter.ink2 }]}>{qty}</Text> : null}
                </PressableScale>
              );
            })}
          </View>
        )}

        {tip && <ChefTip tip={tip} />}
      </StepPage>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: page === last ? roles.bg : roles.butter }}>
      {/* Cook mode is dark: a light clock. The Finish page sets its own (light over its photo). */}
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
          {/* Header: close, the recipe, all ingredients. Both sides are the same width, so the middle is centred. */}
          <View style={[ns.header, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
            <View style={ns.headerSide}>
              <IconButton onDark icon="close" label="Exit cook mode" onPress={close} />
            </View>
            <View style={ns.headerCenter} pointerEvents="none">
              <Text style={[t.type.footnote, { color: onButter.ink2 }]} numberOfLines={1} testID="cook-progress" accessibilityLabel={page ? `${recipe.title}, step ${page} of ${steps.length}` : recipe.title}>
                {recipe.title}
              </Text>
            </View>
            <View style={[ns.headerSide, { alignItems: 'flex-end' }]}>
              {page > 0 ? (
                <IconButton onDark icon="list" label="Show all ingredients" onPress={() => router.push({ pathname: '/cook-ingredients', params: { id: recipe.id, servings: String(servings) } })} />
              ) : (
                <Button kind="plain" onDark size="small" label="Skip" fit={false} accessibilityLabel="Skip to the first step" onPress={() => go(1)} haptic={null} testID="gather-skip" />
              )}
            </View>
          </View>

          {/* One segment per step, filled up to here; tap one to jump there. */}
          <View style={ns.segments} accessibilityLabel="Steps" accessibilityValue={{ min: 0, max: steps.length, now: page }} testID="step-progress">
            {steps.map((_, i) => (
              <PressableScale key={i} onPress={() => go(i + 1)} haptic={null} hitSlop={{ top: 12, bottom: 12 }} accessibilityLabel={`Go to step ${i + 1}${i + 1 < page ? ', done' : i + 1 === page ? ', current' : ''}`} style={{ flex: 1 }}>
                <StepSegment on={i < page} />
              </PressableScale>
            ))}
          </View>

          {onStep && (
            <View style={ns.where}>
              <Text style={[t.type.caption, { color: onButter.ink2 }]} testID="step-number">{`Step ${page} of ${steps.length}`}</Text>
              {/* Timers going in other steps sit beside it, so the step under them never moves when one starts or ends. */}
              {elsewhere.length > 0 && (
                <Animated.View entering={FadeIn.duration(motionDuration.base)} exiting={FadeOut.duration(120)} style={ns.timerPills} testID="timer-pills">
                  <ScrollView horizontal bounces={false} showsHorizontalScrollIndicator={false} contentContainerStyle={ns.timerPillsRow}>
                    {elsewhere.map((tm) => {
                      const ringingHere = tm.status === 'ringing';
                      const where = tm.label === PREHEAT_LABEL ? PREHEAT_LABEL : `Step ${tm.step}`;
                      const time = ringingHere ? 'Time’s up' : clock(secondsLeft(tm, now));
                      return (
                        <PressableScale
                          key={tm.id}
                          onPress={() => (tm.step === page ? undefined : go(tm.step))}
                          haptic="select"
                          hitSlop={4}
                          accessibilityRole="button"
                          accessibilityLabel={`${where} timer, ${ringingHere ? 'time’s up' : `${time} left`}. Go to step ${tm.step}`}
                          style={[ns.pill, ringingHere && ns.pillRinging]}
                          testID="timer-pill"
                        >
                          <Text style={[t.type.amount, { color: ringingHere ? roles.ink : onButter.ink }]} numberOfLines={1}>{`${where} · ${time}`}</Text>
                        </PressableScale>
                      );
                    })}
                  </ScrollView>
                </Animated.View>
              )}
            </View>
          )}

          <View style={{ flex: 1 }}>
            {onStep ? (
              <StepPager page={page - 1} count={steps.length} onSwipe={(i) => go(i + 1)} renderPage={(i) => stepPage(i + 1)} />
            ) : (
              <StepPage bottom={bar.height} active>
                <Text style={[t.type.display, { color: onButter.ink, marginTop: 8 }]} accessibilityRole="header">
                  Gather
                </Text>
                <Text style={[t.type.callout, { color: onButter.ink2, marginTop: 8 }]}>Tap each one as you put it on the counter.</Text>
                {preheat && (
                  <View style={ns.preheat}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[t.type.headline, { color: onButter.ink }]}>{`Preheat oven to\u00A0${preheat.temp}`}</Text>
                      <Text style={[t.type.footnote, { color: onButter.ink2 }]}>{`Takes about ${Math.round(preheat.seconds / 60)} min`}</Text>
                    </View>
                    <PressableScale
                      onPress={() =>
                        preheatTimer
                          ? preheatTimer.status === 'running'
                            ? pause(preheatTimer.id)
                            : resume(preheatTimer.id)
                          : start({ label: PREHEAT_LABEL, slot: 'oven', total: preheat.seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: preheat.step, stepText: shortStep(steps[preheat.step - 1] ?? '') })
                      }
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={preheatTimer ? `Oven timer, ${clock(secondsLeft(preheatTimer, now))} left` : `Start a ${Math.round(preheat.seconds / 60)} minute oven timer`}
                      style={ns.pill}
                      testID="preheat-start"
                    >
                      <Text style={[t.type.amount, { color: onButter.ink }]}>{preheatTimer ? clock(secondsLeft(preheatTimer, now)) : `Start ${clock(preheat.seconds)}`}</Text>
                    </PressableScale>
                  </View>
                )}
                {gatherParts.map((part) => (
                  <View key={part.title ?? ''}>
                    {part.title && (
                      <Text style={[t.type.headline, { color: onButter.ink, marginTop: 24 }]} accessibilityRole="header">
                        {part.title}
                      </Text>
                    )}
                    <View style={ns.grid}>
                      {part.tiles.map(({ key, item, parts }) => {
                        const { name, qty } = partsOf(item, parts > 1);
                        return <GatherChip key={key} name={name} aisle={item.aisle} qty={qty} on={!!gathered[key]} onPress={() => toggleGathered(key)} />;
                      })}
                    </View>
                  </View>
                ))}
              </StepPage>
            )}
            {/* Content scrolling up fades out under the step line instead of being cut off. */}
            <LinearGradient pointerEvents="none" colors={[roles.butter, alpha(roles.butter, 0)]} style={styles.fadeTop} />
          </View>

          {/* Footer: back and the one big button. */}
          <BottomBar bar={bar} dark>
            {page === 0 ? (
              <Button label="I’ve got everything" onPress={gotEverything} haptic={null} accessibilityLabel="I’ve got everything. Go to the first step" style={{ flex: 1 }} testID="start-step-1" />
            ) : (
              <>
                <Button kind="secondary" onDark label="Back" fit={false} accessibilityLabel="Previous step" onPress={() => go(page - 1)} haptic={null} testID="prev-step" />
                <Button label={page === steps.length ? 'Finish' : 'Next'} onPress={() => go(page + 1)} accessibilityLabel={page === steps.length ? 'Finish cooking' : 'Next step'} haptic={null} style={{ flex: 1 }} testID="next-step" />
              </>
            )}
          </BottomBar>
        </>
      )}

    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers for Gather and the steps                                  */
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

/** Rolls the dice for the small surprise. */
const surpriseFor = (recipe: Recipe, found: string[]) => rollBonus(recipe, found, Math.random(), Math.random());

/**
 * A page of Cook mode: it scrolls on its own over a soft fade, with its timer (if any) pinned underneath, always in view.
 * A step that fits doesn't scroll or bounce at all, so its text stays exactly where it is; a longer one scrolls
 * without bouncing. It always opens at the top: once you've left a step it goes back up, out of sight.
 */
function StepPage({ active, timer, bottom, children }: { active: boolean; /** The height of the buttons floating over the page. */ bottom: number; timer?: ReactNode; children: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (active) return;
    const id = setTimeout(() => scroll.current?.scrollTo({ y: 0, animated: false }), 400);
    return () => clearTimeout(id);
  }, [active]);
  const [room, setRoom] = useState(0);
  const [tall, setTall] = useState(0);
  // Anything that doesn't fit scrolls: words never sit under the fade or the timer (the padding under the text lets the
  // last line scroll clear of the fade).
  const scrolls = room > 0 && tall > room + 1;
  return (
    <View style={{ flex: 1, backgroundColor: roles.butter }}>
      <View style={{ flex: 1, minHeight: 0 }}>
        <ScrollView ref={scroll} style={{ flex: 1 }} scrollEnabled={scrolls} bounces={false} alwaysBounceVertical={false} overScrollMode="never" indicatorStyle="white" showsVerticalScrollIndicator={scrolls} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setTall(h)} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={[ns.content, !timer && { paddingBottom: FADE + 16 + bottom }]}>
          {children}
        </ScrollView>
        {timer ? <LinearGradient pointerEvents="none" colors={[alpha(roles.butter, 0), roles.butter]} style={styles.fadeBottom} /> : null}
      </View>
      {timer ? <View style={[ns.pinnedTimer, { paddingBottom: bottom + 12, flexShrink: 0 }]}>{timer}</View> : null}
    </View>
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
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: roles.onBrand, borderRadius: radii.full, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/** The chef's tip: a light bulb, "Chef's tip" and the tip. */
function ChefTip({ tip }: { tip: string }) {
  const t = useTheme();
  return (
    <View style={ns.tip} testID="chef-tip">
      <Icon name="bulb" size={16} color={roles.streak} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[t.type.footnote, t.fonts.semibold, { color: onButter.ink }]}>Chef’s tip</Text>
        <Text style={[t.type.callout, { color: onButter.ink2 }]}>{tip}</Text>
      </View>
    </View>
  );
}

/** One thing to get out: its name and amount. Tapped, it turns green with a check. */
function GatherChip({ name, aisle, qty, on, onPress }: { name: string; aisle?: string; qty: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.set(reduce ? withTiming(on ? 1 : 0, reducedFade) : on ? withSpring(1, { duration: 220, dampingRatio: 0.7 }) : withTiming(0, { duration: 120 }));
  }, [on, reduce, p]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get())) }));
  const check = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get())), transform: [{ scale: reduce ? 1 : 0.4 + 0.6 * p.get() }] }));
  return (
    <PressableScale onPress={onPress} haptic={null} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}`.trim()} style={ns.gather} testID="gather-chip">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ns.gatherOn, fill]} />
      <FoodIcon name={name} aisle={aisle} size={30} />
      <View style={{ flexShrink: 1, flexGrow: 1 }}>
        <Text style={[t.type.callout, t.fonts.semibold, { color: onButter.ink }]} numberOfLines={3}>
          {name}
        </Text>
        {qty ? <Text style={[t.type.footnote, { color: on ? onButter.ink : onButter.ink2 }]} numberOfLines={1}>{qty}</Text> : null}
      </View>
      <Animated.View style={check}>
        <Icon name="check" size={16} color={roles.onBrand} weight="bold" />
      </Animated.View>
    </PressableScale>
  );
}

const RING = 180;
/** On a short phone, or when a step has more than one timer. */
const RING_SMALL = 132;
const SHORT_PHONE = 720;

/**
 * A timer: a ring that empties with the time left in the middle. Tap it to start, pause or go on (and to stop it when
 * it rings); "+1 min" and "Reset" are under it. It never starts on its own.
 */
function TimerRing({ label, seconds, timer: tm, now, size, named, first, onStart, onPause, onResume, onReset, onStop, onAddMinute }: { label: string; seconds: number; timer?: CookTimer; now: number; size: number; /** More than one here: say which. */ named: boolean; first: boolean; onStart: () => void; onPause: () => void; onResume: () => void; onReset: () => void; onStop: () => void; onAddMinute: () => void }) {
  const t = useTheme();
  const ringing = tm?.status === 'ringing';
  const done = ringing || tm?.status === 'done';
  const ready = !tm || isReady(tm);
  const running = tm?.status === 'running';
  const started = !!tm && !ready;
  const left = tm ? secondsLeft(tm, now) : seconds;
  const full = tm?.total ?? seconds;
  const main = !tm ? onStart : done ? onStop : running ? onPause : onResume;
  const says = ringing ? 'Time’s up' : done ? 'Done' : running ? 'Pause' : ready ? 'Start' : 'Resume';
  const small = size < RING;
  return (
    <View style={ns.ringBlock} testID={first ? 'timer-card' : undefined}>
      <PressableScale
        onPress={main}
        haptic="tap"
        accessibilityRole="button"
        accessibilityLabel={done ? `${label} timer. Time’s up. Stop` : running ? `${label} timer, ${clock(left)} left. Pause` : ready ? `Start a ${durationLabel(seconds)} timer` : `${label} timer, ${clock(left)} left. Resume`}
        testID={first ? 'timer-main' : undefined}
      >
        <Ring size={size} stroke={small ? 6 : 8} value={done ? 1 : left / full} ticking={running} color={ringing ? roles.onBrand : roles.brand} track={onButter.empty}>
          {/* Plain text, always: a timer never rolls or fades (equally wide digits, so nothing shifts). */}
          <Text style={[t.type.timer, { color: onButter.ink, maxWidth: size - 32 }, small && ns.timeSmall]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} maxFontSizeMultiplier={1.1} testID={first ? (done ? 'timer-done' : 'timer-display') : undefined}>
            {clock(done ? 0 : left)}
          </Text>
          <View style={ns.says}>
            {done ? null : <Icon name={running ? 'pause' : 'play'} size={11} color={onButter.ink2} />}
            <Text style={[t.type.footnote, { color: ringing ? onButter.ink : onButter.ink2 }]} maxFontSizeMultiplier={1.1}>
              {says}
            </Text>
          </View>
        </Ring>
      </PressableScale>
      {named ? <Text style={[t.type.footnote, { color: onButter.ink2 }]}>{durationLabel(seconds)}</Text> : null}
      {/* Always there, so nothing moves: faded and off until the timer has started. */}
      <View style={ns.timerExtras}>
        <TimerExtra on={started}>
          <Button kind="plain" onDark size="small" label="+1 min" fit={false} accessibilityLabel="Add 1 minute" onPress={onAddMinute} testID={first ? 'timer-add' : undefined} />
        </TimerExtra>
        <TimerExtra on={started}>
          <Button kind="plain" onDark size="small" label="Reset" fit={false} onPress={onReset} testID={first ? 'timer-reset' : undefined} />
        </TimerExtra>
      </View>
    </View>
  );
}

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
/** One line of news, and the space between two. */
const ROW_GAP = 10;
/** The orange block without its photo: 12 above the photo (plus the status bar), 12, the name, the title, 18 below, and its 6 pt edge. */
const FINISH_BLOCK = 12 + 12 + 18 + 44 + 18 + 6;
/** A butter row of news (12 + a 28 line + 12, and its edge), then the tiles (72 + edge), "How was it?" and its chips. */
const EXTRA_ROW = 12 + 28 + 12 + 6;
const FINISH_UNDER = 16 + (72 + 6) + 20 + 28 + 8 + 44 + 8;
/** The fox's circle, half over the photo's bottom edge. */
const FOX_SPOT = 88;

/**
 * Finished: "Dinner's served.", the one screen after cooking. It all fits without scrolling: the
 * dish, the fox celebrating, how it was, and what this dinner did (time, XP, meals, the week's
 * challenge, the streak, and a new level, badge or small surprise) as single lines. Done goes home;
 * only a streak milestone (3, 7, 14, 30, 50, 100 days) gets its own screen first.
 */
function Finish({ recipe, servings, entry, onRate, onPhoto, onDone }: { recipe: Recipe; servings: number; entry: FinishEntry | null; onRate: (r: Rating) => void; onPhoto: (uri: string) => void; onDone: () => void }) {
  const t = useTheme();
  const bar = useBottomBar();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const stats = useStats();
  const { fun, cooked } = useStore();
  // The recipe's picture as it was: your photo pops in over it, even though it's the recipe's cover now.
  const [before] = useState(recipe);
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
    if (entry) void rememberFinish({ recipeId: recipe.id, servings, entry });
    try {
      const uri = await takePhoto();
      if (uri) {
        setTaken(true);
        onPhoto(uri);
        haptics.success();
        if (recipe.discover) toast({ message: 'Photo saved', icon: 'camera' });
        else toast({ message: 'Set as recipe photo', icon: 'camera' });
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

  const zoom = useSharedValue(reduceMotion ? 1 : 1.04);
  useEffect(() => {
    zoom.set(withTiming(1, { duration: 600, easing: EASE_OUT }));
  }, [zoom]);
  const settle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.get() }] }));
  // Three coloured tiles with the numbers (XP, the streak, the week), then the rarer news as butter rows: a new badge, a level, a bonus.
  const extras = [
    newBadges.length > 0 && <FinishLine key="badge" lead={<Flip delay={LINES_AT + 3 * ROW_STAGGER}><Medallion icon={newBadges[0].icon} id={newBadges[0].id} size={28} /></Flip>} text={`New ${newBadges.length === 1 ? 'badge' : 'badges'}: ${newBadges.map((b) => b.title).join(', ')}`} testID="finish-badge" />,
    newLevel && <FinishLine key="level" icon="star" color={roles.brand} text={`Level ${newLevel.level}: ${newLevel.title}`} testID="finish-level" />,
    bonus?.kind === 'lucky' && <FinishLine key="lucky" icon="bolt" color={roles.brand} text={`Lucky pan: ${bonus.xp} XP extra`} testID="bonus-lucky" />,
    bonus?.kind === 'sticker' && <FinishLine key="sticker" icon="gift" color={roles.brand} text={`New sticker: ${bonus.name}`} testID="bonus-sticker" />,
  ].filter(Boolean);
  // Worked out once, from the first frame, and kept: the page never changes height. Room for the rows there are (plus one when
  // a first badge may still arrive), so no empty gap; more is rare and scrolls.
  const [layout] = useState(() => {
    const rows = extras.length + (newBadges.length === 0 && cooked.length <= 1 ? 1 : 0);
    const under = FINISH_UNDER + rows * (EXTRA_ROW + ROW_GAP);
    const block = insets.top + FINISH_BLOCK;
    return { rows, photoH: Math.round(Math.max(140, Math.min((width - 40) * 0.75, height - insets.bottom - FINISH_BAR - block - under))) };
  });
  // The fox lands, then the confetti.
  const FOX_AT = 200;

  return (
    <View style={{ flex: 1, backgroundColor: roles.bg }}>
      {/* The block is orange behind the clock. */}
      <StatusBar style="light" animated />
      <View style={styles2.edge}>
        <View style={[styles2.block, { paddingTop: insets.top + 12 }]}>
          {/* The photo settles from a touch too big. */}
          <View style={[styles2.photo, { height: layout.photoH }]}>
            <Animated.View style={settle}>
              <PhotoFrame recipe={before} hero radius={radii.card} iconSize={56} style={{ width: width - 40, height: layout.photoH }} />
            </Animated.View>
            {/* Your photo pops in over the recipe's, once the camera has slid away. */}
            {photo && (
              <PopIn key={photo} delay={taken && Platform.OS !== 'web' ? 350 : 0} style={StyleSheet.absoluteFill}>
                <PhotoFrame uri={photo} radius={radii.card} accessibilityLabel="Your photo of the dish" style={{ width: width - 40, height: layout.photoH }} />
              </PopIn>
            )}
          </View>
          {/* The fox, over the photo's bottom right corner. */}
          <View pointerEvents="none" style={[styles2.foxPlace, { top: insets.top + 12 + layout.photoH - FOX_SPOT + 16 }]}>
            <PopIn delay={FOX_AT} style={styles2.foxSpot}>
              <Mascot pose="celebration" size={FOX_SPOT} popIn={false} testID="finish-fox" />
            </PopIn>
          </View>
          <Text style={[t.type.footnote, { color: roles.onBrand, marginTop: 12, marginRight: FOX_SPOT }]} numberOfLines={1}>{`${recipe.title} · For ${servings} · ${duration(recipe.minutes)}`}</Text>
          <Animated.View entering={celebrateIn(60, reduceMotion)}>
            <Text style={[t.type.display, { color: roles.onBrand, marginRight: FOX_SPOT - 20 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityRole="header" testID="finish-title">
              {servedTitle(recipe)}
            </Text>
          </Animated.View>
        </View>
      </View>
      {/* Fits without scrolling; it can only scroll with very large text. */}
      <ScrollView style={styles2.finishScroll} contentContainerStyle={[styles2.finishContent, { paddingBottom: bar.height + 8 }]} alwaysBounceVertical={false} showsVerticalScrollIndicator={false} testID="finish-content">
        <View style={styles2.tiles}>
          <FadeUp delay={LINES_AT} style={styles2.tile}>
            <Block color="butter" radius={20} style={styles2.tileIn}>
              <View testID="finish-stats">
                <CountUp to={gained} from={0} delay={LINES_AT + 150} format={(n) => `+${n}`} style={[t.type.title1, { color: roles.ink }]} />
                <Text style={[t.type.footnote, styles2.tileLabel, { color: roles.ink }]}>XP</Text>
              </View>
            </Block>
          </FadeUp>
          {stats.streak > 0 && (
            <FadeUp delay={LINES_AT + ROW_STAGGER} style={styles2.tile}>
              <Block color="orange" radius={20} style={styles2.tileIn}>
                <View testID="finish-streak">
                  <View style={styles2.flameRow}>
                    <CountUp to={stats.streak} from={entry?.streakBefore} delay={LINES_AT + ROW_STAGGER + 150} format={String} style={[t.type.title1, { color: roles.onBrand }]} />
                    <Grow delay={LINES_AT + ROW_STAGGER}><Icon name="flameFill" filled size={20} color={roles.butter} /></Grow>
                  </View>
                  <Text style={[t.type.footnote, styles2.tileLabel, { color: roles.onBrand }]}>day streak</Text>
                </View>
              </Block>
            </FadeUp>
          )}
          <FadeUp delay={LINES_AT + 2 * ROW_STAGGER} style={styles2.tile}>
            <Block color="basil" radius={20} style={styles2.tileIn}>
              <View testID="finish-challenge" accessible accessibilityLabel={`${done} of ${goal} dinners this week`}>
                <Text style={[t.type.title1, { color: roles.onBrand }]}>{`${done}/${goal}`}</Text>
                <Text style={[t.type.footnote, styles2.tileLabel, { color: roles.onBrand }]}>this week</Text>
              </View>
            </Block>
          </FadeUp>
        </View>
        <View style={[styles2.extras, { minHeight: layout.rows * EXTRA_ROW + Math.max(0, layout.rows - 1) * ROW_GAP }]}>
          {extras.map((line, i) => (
            <FadeUp key={i} delay={LINES_AT + (3 + i) * ROW_STAGGER}>
              <Block color="butter" radius={18} style={styles2.extra}>
                {line}
              </Block>
            </FadeUp>
          ))}
        </View>

        <Text style={[t.type.title2, { color: t.c.ink, marginTop: 20 }]}>How was it?</Text>
        <View style={styles2.ratings} accessibilityRole="radiogroup" accessibilityLabel="How it was">
          {RATINGS.map((r) => (
            <View key={r.value} style={{ flex: 1 }}>
              <Chip
                fill
                style={{ flex: 1 }}
                label={r.label}
                icon={r.value === 'amazing' ? 'heart' : undefined}
                selected={rating === r.value}
                accessibilityLabel={r.label}
                onPress={() => {
                  setRating(r.value);
                  onRate(r.value);
                }}
                testID={`rate-${r.value}`}
              />
              {r.value === 'amazing' && rating === 'amazing' && <FloatHeart />}
            </View>
          ))}
        </View>
      </ScrollView>
      <BottomBar bar={bar}>
        <Button kind="secondary" icon="camera" label={photo ? 'Change photo' : 'Add photo'} onPress={snap} faceStyle={{ paddingHorizontal: 20 }} accessibilityLabel={photo ? 'Change the photo of your plate' : 'Add a photo of your plate'} />
        <Button label="Done" onPress={next} style={{ flex: 1 }} testID="finish-done" />
      </BottomBar>
      {/* One burst once the fox has landed, over everything; nothing after it. */}
      <ConfettiBurst count={36} delay={FOX_AT + 250} />
    </View>
  );
}

/** A flame that grows into place. */
function Grow({ delay, children }: { delay: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? 1 : 0.3);
  useEffect(() => {
    if (!reduce) v.set(withDelay(delay, withSpring(1, springs.pop)));
  }, [delay, reduce, v]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: v.get() }] }));
  return <Animated.View style={[{ width: 18, alignItems: 'center', transformOrigin: 'bottom' }, s]}>{children}</Animated.View>;
}

/** A new badge turning over into view, like a card. */
function Flip({ delay, children }: { delay: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) v.set(withDelay(delay, withSpring(1, { duration: 400, dampingRatio: 0.7 })));
  }, [delay, reduce, v]);
  const s = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 2), transform: [{ perspective: 400 }, { rotateY: `${(1 - v.get()) * 180}deg` }] }));
  return <Animated.View style={s}>{children}</Animated.View>;
}

/** When the lines under the photo start to appear, and the time between two. */
const LINES_AT = 500;
const ROW_STAGGER = 120;

/** One piece of news on the Dinner's served screen: a small icon and a line. */
function FinishLine({ icon, color, lead, text, after, testID }: { icon?: IconName; color?: string; /** In place of the icon (a new badge). */ lead?: ReactNode; text: ReactNode; /** Quieter words after it. */ after?: string; testID?: string }) {
  const t = useTheme();
  return (
    <View style={styles2.line} testID={testID}>
      {lead ?? (icon ? <View style={{ width: 28, alignItems: 'center' }}><Icon name={icon} filled size={18} color={color ?? t.c.ink} weight="bold" /></View> : null)}
      {typeof text === 'string' ? (
        <Text style={[t.type.headline, { color: t.c.ink, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {text}
        </Text>
      ) : (
        text
      )}
      {after ? (
        <Text style={[t.type.callout, { color: t.c.ink2, flex: 1 }]} numberOfLines={1}>
          {after}
        </Text>
      ) : null}
    </View>
  );
}

const styles2 = StyleSheet.create({
  finishScroll: { flex: 1 },
  finishContent: { paddingHorizontal: 20, paddingTop: 20 },
  edge: { backgroundColor: roles.brandPressed, borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet, borderCurve: 'continuous' },
  block: { backgroundColor: roles.brand, marginBottom: 6, paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet, borderCurve: 'continuous' },
  photo: { overflow: 'hidden', borderRadius: radii.card },
  foxPlace: { position: 'absolute', right: 28, width: FOX_SPOT, height: FOX_SPOT, zIndex: 2 },
  foxSpot: { width: FOX_SPOT, height: FOX_SPOT, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tile: { flex: 1 },
  tileIn: { paddingHorizontal: 12, paddingVertical: 10 },
  tileLabel: { fontWeight: '700' },
  flameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  extras: { gap: ROW_GAP, marginTop: 10 },
  extra: { paddingHorizontal: 16, paddingVertical: 12 },
  // Always one row: three equal chips.
  ratings: { flexDirection: 'row', gap: 8, marginTop: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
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


/** The soft fade where the step meets the timer and the buttons. */
const FADE = 28;

const styles = StyleSheet.create({
  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 20 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: FADE },
});

export default withProfiler('Cook', CookMode);

/* Styles for Gather and the steps. */
const ns = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.screen, paddingBottom: 12 },
  headerSide: { width: 56 },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  segments: { flexDirection: 'row', gap: 4, paddingHorizontal: 20, paddingVertical: 4 },
  segment: { height: 3, borderRadius: radii.full, backgroundColor: onButter.empty, overflow: 'hidden' },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: FADE + 16 },
  pinnedTimer: { paddingHorizontal: 20, paddingTop: 4 },
  where: { height: 52, paddingLeft: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  timerPills: { flex: 1, minWidth: 0 },
  timerPillsRow: { gap: 8, paddingRight: 20, flexGrow: 1, justifyContent: 'flex-end' },
  pill: { height: 36, paddingHorizontal: 16, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 1, borderColor: onButter.hairline },
  pillRinging: { backgroundColor: roles.onBrand },
  preheat: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, marginTop: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  // Two in a row; a tile whose name has a long word grows wider (up to the whole row) so no word ever breaks in two.
  // Outlined, never a filled grey box.
  gather: { minWidth: '47%', flexGrow: 1, maxWidth: '100%', minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.input, borderCurve: 'continuous', borderWidth: 1, borderColor: onButter.hairline, backgroundColor: 'transparent', overflow: 'hidden' },
  gatherOn: { margin: -1, backgroundColor: roles.success },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, maxWidth: '100%', paddingHorizontal: 12, borderRadius: radii.full, borderWidth: 1, borderColor: onButter.hairline, backgroundColor: 'transparent' },
  tip: { flexDirection: 'row', gap: 12, marginTop: 24 },
  rings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 },
  ringBlock: { alignItems: 'center', gap: 4 },
  timeSmall: { fontSize: typography.title1.fontSize, lineHeight: 36 },
  says: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerExtras: { flexDirection: 'row', gap: 16 },
});
