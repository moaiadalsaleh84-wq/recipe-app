import AsyncStorage from '@react-native-async-storage/async-storage';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { withProfiler } from '../../lib/devProfiler';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { CommonActions } from 'expo-router/react-navigation';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { requestNotificationPermission } from '../../lib/timerAlerts';
import { useReminderPermission } from '../../lib/useReminderPermission';
import { Text } from '../../components/Text';
import Animated, { Easing, FadeIn, FadeOut, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomBar, useBottomBar } from '../../components/BottomBar';
import { EASE_CUBIC, duration as motionDuration, springs } from '../../motion';
import { dishOf } from '../../lib/cookedDish';
import { mainIngredient } from '../../lib/bonus';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/ui';
import type { Ingredient, Recipe } from '../../data/mock';
import { clock, findTimer, isReady, runningElsewhere, secondsLeft, type CookTimer } from '../../lib/cookTimers';
import { haptics } from '../../lib/haptics';
import { preloadSounds } from '../../lib/sounds';
import { keepTogether } from '../../lib/text';
import { tipsForSteps } from '../../lib/chefTip';
import { ingredientsInStep, warnStepProblems } from '../../lib/steps';
import { durationLabel, findTimers } from '../../lib/timers';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { sectionTiles } from '../../lib/ingredientSections';
import { useStore } from '../../state/store';
import { OtherTimers, RingingSpace, useTimers } from '../../state/timers';
import { radii, roles, useTheme } from '../../theme';
import { FoodIcon } from '../../components/FoodIcon';
import { StepText } from '../../components/StepText';
import { StepPager } from '../../components/StepPager';
import { prefetchHero } from '../../lib/prefetch';
import { PressableScale } from '../../components/ui/PressableScale';
import { Finish } from '../../components/brio/Finish';
import { Button as BrioButton, Grain, Tick } from '../../components/brio';
import { useCompact } from '../../components/brio/compact';
import { BrioPattern } from '../../components/brio/BrioPattern';
import { color, type } from '../../theme/brio';
import { Ring } from '../../components/ui/Ring';
import { clearGathered, setGathered, toggleGathered as toggleGatheredIn, useGathered } from '../../state/cookSession';
import { handedFinish, type FinishEntry } from '../../state/finishReturn';

function CookMode() {
  const t = useTheme();
  // The tick sound is loaded before the first tap.
  useEffect(() => preloadSounds(), []);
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
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const store = useStore();
  const { units, logCooked, rateCooked, setCookedPhoto } = store;

  // Opened from another recipe's timer pill: straight to that timer's step.
  const [page, setPage] = useState(() => (finished ? recipe.steps.length + 1 : Math.min(Math.max(0, startStep), recipe.steps.length))); // 0 = get ready, 1..n = steps, n+1 = finish
  // Kept for the whole cook: going back never resets what you've set out.
  // Shared with the "All ingredients" sheet (state/cookSession); cleared when Cook mode closes.
  const gathered = useGathered(recipe.id);
  useEffect(() => () => clearGathered(recipe.id), [recipe.id]);
  // The cooking-history entry, made when you stamp the dinner.
  const [entry, setEntry] = useState<FinishEntry | null>(finished ?? null);
  // Timers live app-wide (src/state/timers.tsx): they keep going outside Cook Mode and ring when the app is closed.
  const { timers, now, start, pause, resume, reset, stop, addTime, clearIdle } = useTimers();
  const counting = timers.some((tm) => tm.status === 'running' || tm.status === 'ringing');
  // Notifications off: a locked phone can't ring, and the timer says so. (In development, ?perm=denied shows it.)
  const perm = useReminderPermission(useLocalSearchParams<{ perm?: string }>().perm);
  const muted = perm === 'denied' || perm === 'undetermined';
  // Shown with your first timer, until "Got it". Not while notifications are off: then Brio couldn't ring.
  const [timerTip, gotTimerTip] = useTimerTip();
  const tipOrNote = (on: boolean) => (!on ? null : muted ? <TimerOffNote denied={perm === 'denied'} /> : timerTip ? <TimerTip onGotIt={gotTimerTip} /> : null);
  // Closing Cook mode silences a ringing alarm and forgets paused and finished timers.
  useEffect(() => () => clearIdle(recipe.id), [recipe.id, clearIdle]);

  // Starting this dish with another one's timer still counting: asked once per timer.
  const [, answered] = useState(0);
  const others = runningElsewhere(timers, recipe.id).filter((tm) => !askedAbout.has(tm.id));
  const answer = (keep: boolean) => {
    for (const tm of others) {
      askedAbout.add(tm.id);
      if (!keep) stop(tm.id);
    }
    answered((n) => n + 1);
  };

  // Ringing with no card to stop it on this page (another dish's timer, or on Gather or the finish).
  const stranded = timers.filter((tm) => tm.status === 'ringing' && (tm.recipeId !== recipe.id || page === recipe.steps.length + 1 || (page === 0 && tm.label !== PREHEAT_LABEL)));

  // Dinner's served opens with this photo: ready long before.
  useEffect(() => prefetchHero(recipe), [recipe]);
  const steps = recipe.steps;
  const last = steps.length + 1;

  // In development: point out recipe text Cook Mode can't link to its ingredients.
  useEffect(() => {
    // Checked recipes list step ingredients by id, so the text-matching warnings don't apply.
    if (recipe && recipe.source !== 'pantry-pop') warnStepProblems(recipe.title, recipe.steps, recipe.ingredients);
  }, [recipe]);

  const go = (p: number) => {
    const next = Math.max(0, Math.min(last, p));
    haptics.select();
    // A finished timer doesn't follow you to the next step. Running ones keep counting.
    for (const tm of timers) if (tm.status === 'ringing' || tm.status === 'done') stop(tm.id);
    setPage(next);
  };
  // The stamp records the dinner, once.
  const stampIt = () => {
    if (!entry) setEntry({ date: logCooked(recipe.id, servings, dishOf(recipe)) });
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
  const [picked, setPicked] = useState<string | null>(null);
  // "I've got everything": ticks every chip and goes to the first step.
  const gotEverything = () => {
    setGathered(recipe.id, Object.fromEntries(gatherTiles.map((g) => [g.key, true])));
    haptics.success();
    go(1);
  };

  const onStep = page >= 1 && page <= steps.length;
  const compact = useCompact();
  // A step that is too tall for its room (a long text, several chips and timers) gets smaller words and chips,
  // so everything is in view; once it has, it stays that way.
  const [dense, setDense] = useState<Record<number, boolean>>({});
  const stepType = compact ? type.l : type.xl;
  const denseType = compact ? type.m : type.l;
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
    // A step with a time in its words always gets a timer, also when the recipe's data lists none.
    const all = meta?.timerSeconds ? [{ label: durationLabel(meta.timerSeconds), seconds: meta.timerSeconds }] : uniqueTimers(findTimers(text));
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
  /** A step's timers: a black card each. */
  const timersOf = (step: number, list: { label: string; seconds: number }[]) => (
    <View style={ns.timers}>
      {list.map(({ label, seconds }, slot) => {
        const tm = timerAt(step, slot, seconds);
        return (
          <TimerCard
            key={slot}
            label={label}
            seconds={seconds}
            timer={tm}
            now={now}
            small={compact || list.length > 1 || height < SHORT_PHONE}
            tiny={list.length > 1}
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
      {tipOrNote(list.some(({ seconds }, slot) => ['running', 'paused'].includes(timerAt(step, slot, seconds)?.status ?? '')))}
    </View>
  );

  /** One step: its text with the amounts and times in orange, what goes in, its tip, and its timer under them. */
  const stepPage = (step: number) => {
    const { main, tip } = tips[step - 1];
    const inStep = ingredientsFor(step);
    const stepTimers = timersFor(step);
    const tight = !!dense[step];
    return (
      <StepPage bottom={bar.height} active={step === page} onTall={() => setDense((d) => (d[step] ? d : { ...d, [step]: true }))} tight={tight} timer={stepTimers.length > 0 ? timersOf(step, stepTimers) : null}>
        <StepText
          text={keepTogether(main)}
          // Only words that have a chip below can be tapped.
          ingredients={inStep}
          quiet
          onPick={(id) => setPicked((p) => (p === id ? null : id))}
          style={tight ? denseType : stepType}
          testID={step === page ? 'cook-step' : undefined}
          accessibilityRole="header"
        />

        {inStep.length > 0 && (
          <View style={[ns.chips, tight && ns.chipsTight]} testID={step === page ? 'in-step' : undefined}>
            {inStep.map((ing) => {
              const { name, qty } = partsOf(ing);
              const on = picked === ing.id;
              return (
                // Tapped (here or in the text), it turns black; its amount is on it. Same size, so nothing moves.
                <PressableScale key={ing.id} onPress={() => setPicked(on ? null : ing.id)} haptic="tap" hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${qty} ${name}`} style={[ns.chip, tight && ns.chipTight, on && ns.chipOn]}>
                  {qty ? <Text style={[ns.chipQty, on && ns.chipTextOn]}>{qty}</Text> : null}
                  <Text style={[ns.chipName, on && ns.chipTextOn]} numberOfLines={2}>
                    {name}
                  </Text>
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
    <View style={{ flex: 1, backgroundColor: page === last ? roles.bg : color.butter }}>
      <RingingSpace inCook timers={stranded} onStop={stop}>
      {counting && <ScreenOn />}
      {page !== last && <Grain pattern={false} />}
      {/* The doodles only fill the header; they fade out before the content. */}
      {page !== last && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 150, overflow: 'hidden' }}>
          <BrioPattern />
          <LinearGradient colors={[BUTTER_CLEAR, color.butter]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 50 }} />
        </View>
      )}
      {/* A dark clock on butter. The Finish page sets its own (light over its photo). */}
      {page !== last && <StatusBar style="dark" animated />}

      {page === last ? (
        <Finish
          recipe={recipe}
          servings={servings}
          entry={entry}
          onStamp={stampIt}
          onRate={(r) => entry && rateCooked(entry.date, r)}
          onPhoto={(uri) => entry && setCookedPhoto(entry.date, uri)}
          onClose={goHome}
        />
      ) : (
        <>
          {/* Header: close, the recipe and where you are, all ingredients. */}
          <View style={[ns.header, { paddingTop: stranded.length ? 6 : Math.max(insets.top, 12) + 6 }]}>
            <Pressable onPress={close} style={ns.round} accessibilityRole="button" accessibilityLabel="Exit cook mode">
              <Icon name="close" size={16} color={color.ink} weight="bold" />
            </Pressable>
            <View style={ns.headerCenter}>
              <Text style={ns.headerTitle} numberOfLines={2} maxFontSizeMultiplier={1.2} testID="cook-progress" accessibilityLabel={page ? `${recipe.title}, step ${page} of ${steps.length}` : recipe.title}>
                {recipe.title}
              </Text>
              {onStep && (
                <Text style={type.s} numberOfLines={1} maxFontSizeMultiplier={1.2} testID="step-number">{`Step ${page} of ${steps.length}`}</Text>
              )}
            </View>
            {page > 0 ? (
              <Pressable onPress={() => router.push({ pathname: '/cook-ingredients', params: { id: recipe.id, servings: String(servings) } })} style={ns.headerPill} accessibilityRole="button" accessibilityLabel="Show all ingredients">
                <Text style={ns.headerPillText} maxFontSizeMultiplier={1.2}>Ingredients</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => go(1)} style={ns.headerPill} accessibilityRole="button" accessibilityLabel="Skip to the first step" testID="gather-skip">
                <Text style={ns.headerPillText} maxFontSizeMultiplier={1.2}>Skip</Text>
              </Pressable>
            )}
          </View>

          {/* One segment per step, filled up to here; tap one to jump there. */}
          <View style={ns.segments} accessibilityLabel="Steps" accessibilityValue={{ min: 0, max: steps.length, now: page }} testID="step-progress">
            {steps.map((_, i) => (
              <PressableScale key={i} onPress={() => go(i + 1)} haptic={null} hitSlop={{ top: 12, bottom: 12 }} accessibilityLabel={`Go to step ${i + 1}${i + 1 < page ? ', done' : i + 1 === page ? ', current' : ''}`} style={{ flex: 1 }}>
                <StepSegment on={i < page} />
              </PressableScale>
            ))}
          </View>

          {/* Timers going in other steps. The row is always there, so the step never moves when one starts or ends. */}
          {onStep && (
            <View style={ns.where}>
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
                          <Text style={[ns.pillText, ringingHere && { color: color.paper }]} numberOfLines={1}>{`${where} · ${time}`}</Text>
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
                <Text style={[type.xl, { marginTop: 16 }]} accessibilityRole="header">
                  Gather
                </Text>
                <Text style={[type.callout, ns.butterInk, { marginTop: 4 }]}>Tap each one as you put it on the counter.</Text>
                {preheat && (
                  <View style={ns.preheat}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={type.bodyBold}>{`Preheat oven to\u00A0${preheat.temp}`}</Text>
                      <Text style={[type.footnote, ns.butterInk]}>{`Takes about ${Math.round(preheat.seconds / 60)} min`}</Text>
                    </View>
                    <PressableScale
                      onPress={() =>
                        preheatTimer
                          ? preheatTimer.status === 'ringing' || preheatTimer.status === 'done'
                            ? stop(preheatTimer.id)
                            : preheatTimer.status === 'running'
                            ? pause(preheatTimer.id)
                            : resume(preheatTimer.id)
                          : start({ label: PREHEAT_LABEL, slot: 'oven', total: preheat.seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: preheat.step, stepText: shortStep(steps[preheat.step - 1] ?? '') })
                      }
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={preheatTimer?.status === 'ringing' ? 'Oven timer, time’s up. Stop' : preheatTimer ? `Oven timer, ${clock(secondsLeft(preheatTimer, now))} left` : `Start a ${Math.round(preheat.seconds / 60)} minute oven timer`}
                      style={ns.preheatButton}
                      testID="preheat-start"
                    >
                      <Text style={ns.preheatText}>{preheatTimer?.status === 'ringing' || preheatTimer?.status === 'done' ? 'Stop' : preheatTimer ? clock(secondsLeft(preheatTimer, now)) : `Start ${clock(preheat.seconds)}`}</Text>
                    </PressableScale>
                  </View>
                )}
                {tipOrNote(preheatTimer?.status === 'running')}
                {gatherParts.map((part) => (
                  <View key={part.title ?? ''}>
                    {part.title && (
                      <Text style={[type.s, { marginTop: 20 }]} accessibilityRole="header">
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
            <LinearGradient pointerEvents="none" colors={[color.butter, BUTTER_CLEAR]} style={styles.fadeTop} />
          </View>

          {/* Footer: back and the one big button. */}
          <BottomBar bar={bar} dark>
            {page === 0 ? (
              <BrioButton label="I’ve got everything" onPress={gotEverything} silent style={{ flex: 1 }} testID="start-step-1" />
            ) : (
              <>
                <BrioButton kind="onButter" label="Back" silent onPress={() => go(page - 1)} style={{ flex: 0.6 }} testID="prev-step" />
                <BrioButton label={page === steps.length ? 'Finish' : 'Next step'} silent onPress={() => go(page + 1)} style={{ flex: 1 }} testID="next-step" />
              </>
            )}
          </BottomBar>
        </>
      )}
      </RingingSpace>
      <OtherTimers timers={others} onKeep={() => answer(true)} onStop={() => answer(false)} />
    </View>
  );
}

/** The screen stays on while a timer counts or rings, and may sleep again once it's stopped or you leave. */
function ScreenOn() {
  // Stopping quickly can deactivate before activation finishes; that's harmless.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

const TIMER_TIP_KEY = 'brio-timer-tip-seen';

/** Whether the one-time timer tip is still to be shown, and the way to put it away for good. */
function useTimerTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(TIMER_TIP_KEY)
      .then((seen) => setShow(!seen))
      .catch(() => {});
  }, []);
  const gotIt = () => {
    setShow(false);
    void AsyncStorage.setItem(TIMER_TIP_KEY, '1').catch(() => {});
  };
  return [show, gotIt] as const;
}

function TimerTip({ onGotIt }: { onGotIt: () => void }) {
  return (
    <View style={ns.off} testID="timer-tip">
      <Text style={ns.offText}>Lock your phone if you like. Brio will ring when it’s done. Tip: turn off silent mode so you hear it.</Text>
      <PressableScale onPress={onGotIt} haptic="tap" style={ns.offButton} accessibilityRole="button" testID="timer-tip-ok">
        <Text style={ns.offButtonText}>Got it</Text>
      </PressableScale>
    </View>
  );
}

/** Under a counting timer while notifications are off: it can't ring on a locked phone. */
function TimerOffNote({ denied }: { denied: boolean }) {
  return (
    <View style={ns.off} testID="timer-off-note">
      <Text style={ns.offText}>Turn on notifications so the timer rings when your phone is locked</Text>
      {/* Never asked yet: the phone has no switch for Brio in Settings until it has been. */}
      <PressableScale onPress={() => (denied ? void Linking.openSettings() : void requestNotificationPermission())} haptic="tap" style={ns.offButton} accessibilityRole="button" testID="timer-off-button">
        <Text style={ns.offButtonText}>{denied ? 'Open Settings' : 'Turn on'}</Text>
      </PressableScale>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers for Gather and the steps                                  */
/* ------------------------------------------------------------------ */

/** Timers already asked about, so keeping one never brings the question back. */
const askedAbout = new Set<string>();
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

/**
 * A page of Cook mode: it scrolls on its own over a soft fade, with its timer (if any) pinned underneath, always in view.
 * A step that fits doesn't scroll or bounce at all, so its text stays exactly where it is; a longer one scrolls
 * without bouncing. It always opens at the top: once you've left a step it goes back up, out of sight.
 */
function StepPage({ active, timer, bottom, onTall, tight, children }: { active: boolean; /** The step doesn't fit as it is: the page asks for a smaller one. */ onTall?: () => void; tight?: boolean; /** The height of the buttons floating over the page. */ bottom: number; timer?: ReactNode; children: ReactNode }) {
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
  useEffect(() => {
    if (scrolls && !tight) onTall?.();
  }, [scrolls, tight, onTall]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, minHeight: 0 }}>
        <ScrollView ref={scroll} style={{ flex: 1 }} scrollEnabled={scrolls} bounces={false} alwaysBounceVertical={false} overScrollMode="never" showsVerticalScrollIndicator={scrolls} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setTall(h)} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={[ns.content, !timer && { paddingBottom: FADE + 16 + bottom }]}>
          {children}
        </ScrollView>
        {timer ? <LinearGradient pointerEvents="none" colors={[BUTTER_CLEAR, color.butter]} style={styles.fadeBottom} /> : null}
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
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.ink, borderRadius: radii.full, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/** The chef's tip: a light bulb, "Chef's tip" and the tip. */
function ChefTip({ tip }: { tip: string }) {
  return (
    <View style={ns.tip} testID="chef-tip">
      <Icon name="bulb" size={16} color={color.butterInk} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.footnote, { fontWeight: '700', color: color.butterInk }]}>Chef’s tip</Text>
        <Text style={type.callout}>{tip}</Text>
      </View>
    </View>
  );
}

/** One thing to get out: its name and amount. Tapped, it gets a green tick. */
function GatherChip({ name, aisle, qty, on, onPress }: { name: string; aisle?: string; qty: string; on: boolean; onPress: () => void }) {
  // Ticking: no bounce and no scale. The fill comes in fast (150 ms, ease-out) and the text fades to grey; unticking is the same, backwards.
  const p = useSharedValue(on ? 1 : 0);
  const shown = useRef(on);
  useEffect(() => {
    // Already ticked when it appears: simply there. Only a change you make animates.
    if (shown.current === on) return;
    shown.current = on;
    p.set(withTiming(on ? 1 : 0, { duration: 150, easing: Easing.out(Easing.quad) }));
  }, [on, p]);
  const card = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.get(), [0, 1], [color.paper, color.basilSoft]) }));
  const ring = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.get(), [0, 1], ['rgba(0,0,0,0)', color.basil]), borderColor: interpolateColor(p.get(), [0, 1], ['#CFCBC2', color.basil]) }));
  const tick = useAnimatedStyle(() => ({ opacity: p.get() }));
  const text = useAnimatedStyle(() => ({ opacity: 1 - 0.5 * p.get() }));
  return (
    <PressableScale onPress={onPress} scaleTo={1} haptic={null} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${qty} ${name}`.trim()} style={ns.gatherOuter} testID="gather-chip">
      <Animated.View style={[ns.gather, { minWidth: undefined, flexGrow: 1 }, card]}>
      <FoodIcon name={name} aisle={aisle} size={28} />
      <Animated.View style={[{ flexShrink: 1, flexGrow: 1 }, text]}>
        <Text style={[type.callout, { fontWeight: '600' }]} numberOfLines={3}>
          {name}
        </Text>
        {qty ? <Text style={[type.footnote, ns.butterInk]} numberOfLines={1}>{qty}</Text> : null}
      </Animated.View>
      <Animated.View style={[ns.check, ring]}>
        <Animated.View style={tick}>
          <Tick size={12} color={color.paper} />
        </Animated.View>
      </Animated.View>
      </Animated.View>
    </PressableScale>
  );
}

/** On a short phone the timer card is smaller. */
const SHORT_PHONE = 720;

/**
 * A timer: a black card with the time left and a round button inside a ring that empties. Tap the button (or the
 * time) to start, pause or go on (and to stop it when it rings); "+1 min" and "Reset" once it has started. It
 * never starts on its own.
 */
function TimerCard({ label, seconds, timer: tm, now, small, tiny = false, first, onStart, onPause, onResume, onReset, onStop, onAddMinute }: { label: string; seconds: number; timer?: CookTimer; now: number; small: boolean; /** Two or more timers on one step: slimmer, so the ingredients above them keep their room. */ tiny?: boolean; first: boolean; onStart: () => void; onPause: () => void; onResume: () => void; onReset: () => void; onStop: () => void; onAddMinute: () => void }) {
  const ringing = tm?.status === 'ringing';
  const done = ringing || tm?.status === 'done';
  const ready = !tm || isReady(tm);
  const running = tm?.status === 'running';
  const started = !!tm && !ready;
  const left = tm ? secondsLeft(tm, now) : seconds;
  const full = tm?.total ?? seconds;
  const main = !tm ? onStart : done ? onStop : running ? onPause : onResume;
  const says = ringing ? 'Time’s up' : done ? 'Done' : running ? 'Running' : ready ? durationLabel(seconds) : 'Paused';
  const size = tiny ? 52 : small ? 68 : 92;
  return (
    <View style={[ns.card, small && ns.cardSmall, tiny && ns.cardTiny]} testID={first ? 'timer-card' : undefined}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={ns.cardLabel} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          {says}
        </Text>
        <Text style={[ns.time, small && ns.timeSmall, tiny && ns.timeTiny]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} maxFontSizeMultiplier={1.1} testID={first ? (done ? 'timer-done' : 'timer-display') : undefined}>
          {clock(done ? 0 : left)}
        </Text>
        {started && (
          <View style={ns.extras}>
            <Pressable onPress={onAddMinute} hitSlop={10} accessibilityRole="button" accessibilityLabel="Add 1 minute" testID={first ? 'timer-add' : undefined}>
              <Text style={ns.extra}>+1 min</Text>
            </Pressable>
            <Pressable onPress={onReset} hitSlop={10} accessibilityRole="button" accessibilityLabel="Reset" testID={first ? 'timer-reset' : undefined}>
              <Text style={ns.extra}>Reset</Text>
            </Pressable>
          </View>
        )}
      </View>
      <PressableScale
        onPress={main}
        haptic="tap"
        accessibilityRole="button"
        accessibilityLabel={done ? `${label} timer. Time’s up. Stop` : running ? `${label} timer, ${clock(left)} left. Pause` : ready ? `Start a ${durationLabel(seconds)} timer` : `${label} timer, ${clock(left)} left. Resume`}
        testID={first ? 'timer-main' : undefined}
      >
        <Ring size={size} stroke={5} value={done ? 1 : left / full} ticking={running} color={ringing ? color.tomato : color.butter} track="rgba(255,255,255,0.18)">
          <View style={[ns.play, { width: size - 18, height: size - 18, borderRadius: size }]}>
            {done ? <Tick size={small ? 18 : 24} color={color.ink} /> : <Icon name={running ? 'pause' : 'play'} size={tiny ? 15 : small ? 18 : 24} color={color.ink} />}
          </View>
        </Ring>
      </PressableScale>
    </View>
  );
}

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


/** The butter of the page, see-through (for the fades). */
const BUTTER_CLEAR = 'rgba(255,210,63,0)';

/** The soft fade where the step meets the timer and the buttons. */
const FADE = 28;

const styles = StyleSheet.create({
  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 20 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: FADE },
});

export default withProfiler('Cook', CookMode);

/* Styles for Gather and the steps. */
const WHITE_CARD = { backgroundColor: color.paper, boxShadow: '0px 3px 0px rgba(92,71,0,0.18)' } as const;
const ns = StyleSheet.create({
  butterInk: { color: color.butterInk },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  headerCenter: { flex: 1, minWidth: 0, alignItems: 'center' },
  headerTitle: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: color.butterInk, textAlign: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.paper, alignItems: 'center', justifyContent: 'center' },
  headerPill: { height: 44, minWidth: 56, borderRadius: 22, paddingHorizontal: 14, backgroundColor: color.paper, alignItems: 'center', justifyContent: 'center' },
  headerPillText: { fontSize: 14, fontWeight: '700', color: color.ink },
  segments: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingVertical: 4 },
  segment: { height: 5, borderRadius: radii.full, backgroundColor: 'rgba(92,71,0,0.18)', overflow: 'hidden' },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: FADE + 16 },
  pinnedTimer: { paddingHorizontal: 16, paddingTop: 4 },
  where: { height: 40, paddingLeft: 16, justifyContent: 'center' },
  timerPills: { minWidth: 0 },
  timerPillsRow: { gap: 8, paddingRight: 16, flexGrow: 1, justifyContent: 'flex-end' },
  pill: { height: 32, paddingHorizontal: 14, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: color.paper },
  pillRinging: { backgroundColor: color.ink },
  pillText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], color: color.ink },
  preheat: { ...WHITE_CARD, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 14, borderRadius: 20 },
  preheatButton: { height: 40, paddingHorizontal: 16, borderRadius: 14, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  preheatText: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], color: color.paper },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  // Two in a row; a tile whose name has a long word grows wider (up to the whole row) so no word ever breaks in two.
  gatherOuter: { minWidth: '47%', flexGrow: 1, maxWidth: '100%' },
  gather: { ...WHITE_CARD, flexGrow: 1, maxWidth: '100%', minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderCurve: 'continuous' },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CFCBC2', alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  chipsTight: { gap: 6, marginTop: 10 },
  chipTight: { minHeight: 34, paddingHorizontal: 11, borderRadius: 14 },
  chip: { ...WHITE_CARD, flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16 },
  chipOn: { backgroundColor: color.ink },
  chipTextOn: { color: color.paper },
  chipQty: { fontSize: 15, fontWeight: '700', color: color.ink },
  chipName: { flexShrink: 1, fontSize: 15, color: color.ink },
  tip: { flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.55)' },
  timers: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 16, borderRadius: 28, borderCurve: 'continuous', backgroundColor: color.ink },
  cardSmall: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22 },
  cardTiny: { paddingVertical: 6, paddingHorizontal: 18, borderRadius: 20 },
  off: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, padding: 10, paddingLeft: 14, borderRadius: 18, backgroundColor: color.paper },
  offText: { flex: 1, fontSize: 13, lineHeight: 17, fontWeight: '600', color: color.ink },
  offButton: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: color.ink, justifyContent: 'center' },
  offButtonText: { fontSize: 13, fontWeight: '700', color: color.paper },
  timeTiny: { fontSize: 28, lineHeight: 32 },
  cardLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.65)' },
  time: { ...type.xxl, color: color.paper, fontVariant: ['tabular-nums'] },
  timeSmall: { fontSize: 34, lineHeight: 38 },
  extras: { flexDirection: 'row', gap: 18, marginTop: 2 },
  extra: { fontSize: 14, fontWeight: '700', color: color.butter },
  play: { backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
});
