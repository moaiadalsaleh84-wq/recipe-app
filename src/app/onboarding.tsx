/**
 * First launch, screens 01–24 of design-handoff/screens/onboarding. 13–20 (the share practice) show only when
 * SHARE_PRACTICE is on. Every answer is saved as it's given, so Back shows it again, and the current step is saved too,
 * so closing the app mid-way resumes there. Once finished it never shows again.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Button, Screen, type Tone } from '../components/brio';
import { Answer, Blockers, Cooked, Count, Insight, Where } from '../components/onboarding/About';
import { Fit } from '../components/onboarding/Fit';
import { Hello } from '../components/onboarding/Hello';
import { Diet, Household, Name, Weeknight, When } from '../components/onboarding/Kitchen';
import { TopBar } from '../components/onboarding/kit';
import { Deal } from '../components/onboarding/plan/Deal';
import { Paywall } from '../components/onboarding/plan/Paywall';
import { Week } from '../components/onboarding/plan/Week';
import { SharePractice } from '../components/onboarding/share/SharePractice';
import { STEP_KEY } from '../components/onboarding/stepKey';
import { Text, TextCap } from '../components/Text';
import { track } from '../lib/analytics';
import { askReminderPermission } from '../lib/dinnerReminders';
import { ideaTime } from '../lib/dinnerTime';
import { SHARE_PRACTICE } from '../lib/features';
import { dayKey, firstWeek } from '../lib/firstWeek';
import { haptics } from '../lib/haptics';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

const STEPS = ['hello', 'where', 'count', 'cooked', 'insight', 'blockers', 'answer', 'household', 'diet', 'weeknight', 'when', 'name', 'share', 'deal', 'week', 'paywall'] as const;
type Step = (typeof STEPS)[number];
/** The steps that are switched on. */
const ON: readonly Step[] = STEPS.filter((s) => s !== 'share' || SHARE_PRACTICE);
/** Chapter (0 = About you, 1 = Your kitchen) and how full its bar is. */
const PROGRESS: Record<Exclude<Step, 'hello' | 'share' | 'deal' | 'week' | 'paywall'>, [number, number]> = {
  where: [0, 0.25],
  count: [0, 0.45],
  cooked: [0, 0.6],
  insight: [0, 0.75],
  blockers: [0, 0.85],
  answer: [0, 1],
  household: [1, 0.2],
  diet: [1, 0.4],
  weeknight: [1, 0.55],
  when: [1, 0.75],
  name: [1, 0.95],
};
/** What applies if a question is never touched. */
const DEFAULTS = { household: 2, maxMinutes: 45, weekendsLonger: true, dinnerTime: '18:30', nightsPerWeek: 3 };

/** Every screen is drawn to fit without scrolling, so the phone's text size setting doesn't enlarge it. */
export default function Onboarding() {
  return (
    <TextCap.Provider value={1}>
      <Fit>
        <Steps />
      </Fit>
    </TextCap.Provider>
  );
}

function Steps() {
  // The dev page's restart sends a new value, so this starts over even if it was already open.
  const { restart } = useLocalSearchParams<{ restart?: string }>();
  const { profile, setProfile, completeOnboarding, allRecipes, pantry, isPro } = useStore();
  const [step, setStep] = useState<Step | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STEP_KEY)
      .then((v) => setStep(ON.includes(v as Step) ? (v as Step) : v === 'share' ? 'deal' : 'hello'))
      .catch(() => setStep('hello'));
  }, [restart]);
  useEffect(() => {
    if (!step) return;
    AsyncStorage.setItem(STEP_KEY, step).catch(() => {});
    track('onboarding_step_viewed', { step });
  }, [step]);

  const index = step ? ON.indexOf(step) : 0;
  const go = (by: 1 | -1) => {
    Keyboard.dismiss();
    setStep(ON[Math.max(0, Math.min(ON.length - 1, index + by))]);
  };
  const next = () => {
    if (step) track('onboarding_step_completed', { step });
    go(1);
  };
  const back = () => go(-1);

  // Android's back button walks back through the questions.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // The share practice walks back through its own screens.
      if (index === 0 || step === 'share') return false;
      back();
      return true;
    });
    return () => sub.remove();
  });

  if (!step) return <View style={{ flex: 1, backgroundColor: color.butter }} />;
  if (step === 'hello') return <Hello onStart={next} />;

  const sources = profile.sources ?? [];
  const blockers = profile.blockers ?? [];
  const household = profile.household ?? DEFAULTS.household;
  const maxMinutes = profile.maxMinutes ?? DEFAULTS.maxMinutes;
  const weekends = profile.weekendsLonger ?? DEFAULTS.weekendsLonger;
  const dinner = profile.dinnerTime ?? DEFAULTS.dinnerTime;
  const nights = profile.nightsPerWeek ?? DEFAULTS.nightsPerWeek;

  /** Dinner is saved; the daily idea is on only after a yes here and on the phone's own question. */
  const saveDinner = (wants: boolean) => setProfile({ dinnerTime: dinner, nightsPerWeek: nights, reminder: { ...profile.reminder, enabled: wants, time: ideaTime(dinner) } });
  const askForIdeas = async () => {
    if (asking) return;
    setAsking(true);
    saveDinner(await askReminderPermission());
    setAsking(false);
    next();
  };
  const finish = () => {
    track('onboarding_step_completed', { step: step ?? 'paywall' });
    Keyboard.dismiss();
    setProfile({ name: profile.name.trim() });
    completeOnboarding();
    void AsyncStorage.removeItem(STEP_KEY).catch(() => {});
    router.replace('/');
  };
  if (step === 'share') return <SharePractice onBack={back} onDone={next} />;
  const first = profile.name.trim().split(/\s+/)[0] ?? '';
  const theWeek = () => firstWeek({ now: new Date(), nights, maxMinutes, weekendsLonger: weekends, recipes: allRecipes, pantry, diets: profile.diets, goal: profile.goals });
  if (step === 'deal')
    return <Deal name={first} nights={nights} dinner={dinner} people={household} signedAt={profile.dealSignedAt} onSign={() => setProfile({ dealSignedAt: new Date().toISOString() })} onBack={back} onContinue={next} />;
  if (step === 'week') {
    const week = theWeek();
    const keep = () => {
      setProfile({ firstWeek: week.flatMap((d) => (d.recipe ? [{ date: dayKey(d.date), recipeId: d.recipe.id }] : [])) });
      // Someone who already has Pro isn't asked to buy it.
      if (isPro) finish();
      else next();
    };
    return <Week name={first} people={household} maxMinutes={maxMinutes} diets={profile.diets} dinner={dinner} week={week} onBack={back} onContinue={keep} />;
  }
  if (step === 'paywall') return <Paywall name={first} onDone={finish} />;

  let body: ReactNode;
  let button = 'Continue';
  let ready = true;
  let press = next;
  let skip: (() => void) | undefined;
  let tone: Tone = 'paper';
  switch (step) {
    case 'where':
      body = <Where picked={sources} onPick={(v) => setProfile({ sources: v })} />;
      ready = sources.length > 0;
      break;
    case 'count':
      body = <Count picked={profile.savedCount} onPick={(v) => setProfile({ savedCount: v })} />;
      ready = !!profile.savedCount;
      break;
    case 'cooked':
      body = <Cooked picked={profile.cookedShare} onPick={(v) => setProfile({ cookedShare: v })} />;
      ready = !!profile.cookedShare;
      break;
    case 'insight':
      body = <Insight name={profile.name.trim().split(/\s+/)[0] ?? ''} />;
      button = 'That makes sense';
      tone = 'ink';
      break;
    case 'blockers':
      body = <Blockers picked={blockers} onPick={(v) => setProfile({ blockers: v })} />;
      ready = blockers.length > 0;
      break;
    case 'answer':
      body = <Answer picked={blockers} />;
      button = 'Nice, keep going';
      break;
    case 'household':
      body = <Household size={household} onPick={(n) => setProfile({ household: n })} />;
      press = () => {
        setProfile({ household });
        next();
      };
      break;
    case 'diet':
      body = (
        <Diet
          picked={profile.diets}
          onPick={(diets) => setProfile({ diets })}
          onNone={() => {
            haptics.select();
            setProfile({ diets: [] });
            next();
          }}
        />
      );
      skip = next;
      break;
    case 'weeknight':
      body = <Weeknight max={maxMinutes} onPick={(n) => setProfile({ maxMinutes: n })} weekends={weekends} onWeekends={(v) => setProfile({ weekendsLonger: v })} recipes={allRecipes} diets={profile.diets} />;
      press = () => {
        setProfile({ maxMinutes, weekendsLonger: weekends });
        next();
      };
      break;
    case 'when':
      body = <When dinner={dinner} onDinner={(v) => setProfile({ dinnerTime: v })} nights={nights} onNights={(n) => setProfile({ nightsPerWeek: n })} />;
      button = 'Send me one idea a day';
      press = () => void askForIdeas();
      break;
    case 'name':
      body = <Name value={profile.name} onChange={(v) => setProfile({ name: v })} onDone={next} />;
      press = () => {
        setProfile({ name: profile.name.trim() });
        next();
      };
      skip = next;
      break;
  }

  const [chapter, fraction] = PROGRESS[step];
  return (
    <Screen
      page={step}
      tone={tone}
      header={<TopBar chapter={chapter} fraction={fraction} dark={tone === 'ink'} onBack={back} onSkip={skip} />}
      footer={
        <View>
          <Button label={button} kind={tone === 'ink' ? 'butter' : 'black'} disabled={!ready} onPress={press} testID="ob-next" />
          {step === 'when' && (
            <Pressable
              onPress={() => {
                haptics.select();
                saveDinner(false);
                next();
              }}
              hitSlop={8}
              style={styles.under}
              accessibilityRole="button"
              testID="ob-not-now">
              <Text style={[type.callout, styles.underText]}>Not now</Text>
            </Pressable>
          )}
        </View>
      }>
      {/* A new key each step: it starts at the top and fades in. */}
      <Animated.View key={step} entering={FadeIn.duration(180)} style={styles.page}>
        {body}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 8 },
  under: { alignSelf: 'center', marginTop: 14 },
  underText: { fontWeight: '600' },
});
