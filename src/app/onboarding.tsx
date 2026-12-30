/**
 * First launch, screens 01–24 of design-handoff/screens/onboarding. 13–20 (the share practice) show only when
 * SHARE_PRACTICE is on. Every answer is saved as it's given, so Back shows it again, and the current step is saved too,
 * so closing the app mid-way resumes there. Once finished it never shows again.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Screen, type Tone } from '../components/brio';
import { Answer, Blockers, Cooked, Count, Insight, Where } from '../components/onboarding/About';
import { Hello } from '../components/onboarding/Hello';
import { Diet, Household, Ideas, Name, Weeknight, When } from '../components/onboarding/Kitchen';
import { TopBar } from '../components/onboarding/kit';
import { Arrive } from '../components/onboarding/motion';
import { Deal } from '../components/onboarding/plan/Deal';
import { Paywall } from '../components/onboarding/plan/Paywall';
import { Tonight } from '../components/onboarding/plan/Tonight';
import { Week } from '../components/onboarding/plan/Week';
import { SharePractice } from '../components/onboarding/share/SharePractice';
import { STEP_KEY } from '../components/onboarding/stepKey';
import { Text, TextCap } from '../components/Text';
import { track } from '../lib/analytics';
import { answersOf, dinnerPatch, ideasPatch, shownDefaults } from '../lib/answers';
import { ideaTime } from '../lib/dinnerTime';
import { askReminderPermission } from '../lib/dinnerReminders';
import { SHARE_PRACTICE } from '../lib/features';
import { dayKey, firstWeek } from '../lib/firstWeek';
import { haptics } from '../lib/haptics';
import { resumeAt, stepAfter, stepsFor, type Step } from '../lib/onboardingSteps';
import { useTonightPick } from '../lib/tonightPick';
import { fitsDiet } from '../lib/onboardingPicks';
import { whyPicked } from '../lib/whyTonight';
import { springs } from '../motion';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

/** The steps that are switched on: the share practice only when it is on. */
const baseOrder = (tonight: boolean, pro: boolean) => stepsFor({ share: SHARE_PRACTICE, tonight, pro });
/** Chapter (0 = About you, 1 = Your kitchen) and how full its bar is. */
const PROGRESS: Record<Exclude<Step, 'hello' | 'share' | 'deal' | 'week' | 'tonight' | 'paywall'>, [number, number]> = {
  where: [0, 0.2],
  ideas: [0, 0.35],
  count: [0, 0.48],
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
/** The phone's text size setting doesn't enlarge these pages; they're set at readable sizes. */
export default function Onboarding() {
  return (
    <TextCap.Provider value={1}>
      <Steps />
    </TextCap.Provider>
  );
}

function Steps() {
  // The dev page's restart sends a new value, so this starts over even if it was already open.
  const { restart } = useLocalSearchParams<{ restart?: string }>();
  const { profile, setProfile, completeOnboarding, allRecipes, pantry, isPro, favorites, customRecipes } = useStore();
  const [step, setStep] = useState<Step | null>(null);
  const [asking, setAsking] = useState(false);
  // Which way the next page slides in: from the right going on, from the left going back.
  const [way, setWay] = useState<1 | -1>(1);
  const { width } = useWindowDimensions();
  // Tonight's real pick, if there is one: "Here's tonight" is left out when there isn't.
  const { tonight } = useTonightPick();
  const order = baseOrder(!!tonight, isPro);

  useEffect(() => {
    AsyncStorage.getItem(STEP_KEY)
      .then((v) => setStep(resumeAt(v, baseOrder(true, false))))
      .catch(() => setStep('hello'));
  }, [restart]);
  useEffect(() => {
    if (!step) return;
    AsyncStorage.setItem(STEP_KEY, step).catch(() => {});
    track('onboarding_step_viewed', { step });
  }, [step]);

  // What a question opens on is saved as soon as it is on screen: the answer is what they see, touched or not.
  useEffect(() => {
    if (!step) return;
    const patch = shownDefaults(profile, step);
    if (Object.keys(patch).length) setProfile(patch);
  }, [step, profile, setProfile]);

  const index = step ? order.indexOf(step) : 0;
  const go = (by: 1 | -1) => {
    Keyboard.dismiss();
    setWay(by);
    setStep(order[Math.max(0, Math.min(order.length - 1, index + by))]);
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
  const { household, maxMinutes, weekendsLonger: weekends, dinnerTime: dinner, nightsPerWeek: nights } = answersOf(profile);

  /** The daily idea is on only after a yes here and on the phone's own question. */
  const askForIdeas = async () => {
    if (asking) return;
    setAsking(true);
    setProfile(ideasPatch(profile, await askReminderPermission()));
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
  /** A whole page sliding in from the side. */
  const slid = (page: ReactNode, behind: string) => (
    <View style={[styles.behind, { backgroundColor: behind }]}>
      <Arrive key={step} x={way * width * 0.6} y={0} spring={springs.settle} style={styles.behind}>
        {page}
      </Arrive>
    </View>
  );
  if (step === 'share') return <SharePractice onBack={back} onDone={next} />;
  const first = profile.name.trim().split(/\s+/)[0] ?? '';
  const theWeek = () => firstWeek({ now: new Date(), nights, maxMinutes, weekendsLonger: weekends, recipes: allRecipes, pantry, diets: profile.diets, goal: profile.goals });
  if (step === 'deal')
    return slid(<Deal name={first} nights={nights} dinner={dinner} people={household} signedAt={profile.dealSignedAt} onSign={() => setProfile({ dealSignedAt: new Date().toISOString() })} onBack={back} onContinue={next} />, color.butter);
  if (step === 'week') {
    const week = theWeek();
    const keep = () => {
      setProfile({ firstNight: dayKey(week[0].date), firstWeek: week.flatMap((d) => (d.recipe ? [{ date: dayKey(d.date), recipeId: d.recipe.id }] : [])) });
      // Tonight's pick comes before any ask for money, if there is a real one (the week just planned, or a save of theirs).
      const tonightReal = week.some((d) => dayKey(d.date) === dayKey(new Date()) && d.recipe) || !!tonight;
      if (tonightReal) {
        track('onboarding_step_completed', { step });
        setWay(1);
        setStep('tonight');
      }
      // Someone who already has Pro isn't asked to buy it.
      else if (isPro) finish();
      else next();
    };
    return slid(<Week name={first} people={household} maxMinutes={maxMinutes} diets={profile.diets} dinner={dinner} week={week} onBack={back} onContinue={keep} />, color.paper);
  }
  if (step === 'tonight' && tonight) {
    // After tonight: the paywall, or the end for a Pro member.
    const afterTonight = () => {
      if (stepAfter(order, 'tonight')) next();
      else finish();
    };
    const mine = favorites.includes(tonight.recipe.id) || customRecipes.some((r) => r.id === tonight.recipe.id);
    const why = whyPicked({ minutes: tonight.recipe.minutes, maxMinutes, diets: profile.diets, fitsDiet: fitsDiet(tonight.recipe, profile.diets), origin: tonight.fromPlan ? 'plan' : mine ? 'saves' : 'brio' });
    return slid(<Tonight name={first} recipe={tonight.recipe} have={tonight.have} needed={tonight.needed} dinner={dinner} why={why} onBack={back} onLove={afterTonight} />, color.butter);
  }
  if (step === 'paywall' || step === 'tonight') return slid(<Paywall name={first} onDone={finish} />, color.paper);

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
    case 'ideas':
      body = <Ideas time={ideaTime(dinner)} />;
      button = 'Yes, send me ideas';
      press = () => void askForIdeas();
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
      // Skipping means "nothing to leave out", not "keep what was ticked".
      skip = () => {
        setProfile({ diets: [] });
        next();
      };
      break;
    case 'weeknight':
      body = <Weeknight max={maxMinutes} onPick={(n) => setProfile({ maxMinutes: n })} weekends={weekends} onWeekends={(v) => setProfile({ weekendsLonger: v })} recipes={allRecipes} diets={profile.diets} />;
      press = () => {
        setProfile({ maxMinutes, weekendsLonger: weekends });
        next();
      };
      break;
    case 'when':
      body = <When dinner={dinner} onDinner={(v) => setProfile({ dinnerTime: v })} nights={nights} onNights={(n) => setProfile({ nightsPerWeek: n })} ideas={profile.reminder.enabled} />;
      // The idea's time follows the dinner time picked here.
      press = () => {
        setProfile(dinnerPatch(profile, profile.reminder.enabled));
        next();
      };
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
          {step === 'ideas' && (
            <Pressable
              onPress={() => {
                // No system question, so it can still be asked another time.
                haptics.select();
                setProfile(ideasPatch(profile, false));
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
      {/* A new key each step: it starts at the top and slides in. */}
      <Arrive key={step} x={way * width * 0.6} y={0} spring={springs.settle} style={styles.page}>
        {body}
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 8 },
  behind: { flex: 1 },
  under: { alignSelf: 'center', marginTop: 14 },
  underText: { fontWeight: '600' },
});
