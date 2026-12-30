/**
 * Pro paywall. Persuasive, never deceptive.
 *
 * Uses: context-matched headline (why it opened), benefits ordered by the user's own goals,
 * Biscuit, a preselected yearly plan with truthful per-week anchoring and
 * savings computed from real prices, a transparent trial timeline with a reminder (risk reversal),
 * only two choices (Hick's law), and a celebratory success moment (peak-end rule).
 *
 * Deliberately NOT used (App Store guideline 3.1.2, EU consumer law, and they backfire):
 * fake timers or scarcity, invented reviews or user counts, guilt-tripping copy,
 * hidden or delayed close buttons, hidden prices or renewal terms.
 */
import { IconButton } from '../components/ui/IconButton';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../components/Icon';
import { PressableScale } from '../components/ui/PressableScale';
import { BottomBar, useBottomBar } from '../components/BottomBar';
import { useToast } from '../components/ui/Toast';
import { Button, TextButton } from '../components/ui';
import { scheduleTrialReminder } from '../lib/trialReminder';
import { benefitsFor, goalPhrase, type Goal } from '../data/onboarding';
import { haptics } from '../lib/haptics';
import { nb, noWidow } from '../lib/text';
import { useProGate, type PaywallSource } from '../lib/pro';
import { useTonightPick } from '../lib/tonightPick';
import { TextButton as NightTextButton } from '../components/night';
import {
  MANAGE_SUBSCRIPTIONS_URL,
  PLANS,
  PURCHASES_ARE_MOCK,
  PurchaseCancelled,
  TERMS_URL,
  money,
  perWeek,
  purchase,
  restore,
  loadPlans,
  savingsPct,
  type Plan,
  type PlanId,
} from '../lib/purchases';
import { FREE_LIMITS, useStore } from '../state/store';
import { radii, roles, typography, useTheme } from '../theme';
import { Chip } from '../components/ui/Chip';
import { type as brioType, color } from '../theme/brio';
import { swapSheet } from '../lib/pushOnce';
import { Grain } from '../components/brio';

type Source = PaywallSource;

export default function Paywall() {
  const { source = 'settings', then } = useLocalSearchParams<{ source?: Source; then?: string }>();
  const { offerPro, isPro } = useProGate();
  // Value before money: nothing about Pro until your first "Dinner's served".
  if (!offerPro && !isPro) {
    if (source === 'onboarding') return <Redirect href={then ? { pathname: '/recipe/[id]', params: { id: then } } : '/'} />;
    return <CookFirst source={source} />;
  }
  return <PaywallScreen />;
}

/** On the iPhone this page is a sheet, already under the clock (except as a step of the welcome quiz). */
function useSheetInsets(source: Source) {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'ios' && source !== 'onboarding' ? { ...insets, top: 10 } : insets;
}

/**
 * A free limit reached before your first cooked dinner: no paywall yet. It suggests cooking
 * one of the recipes you already have (tonight's pick), and "Not now" goes back.
 */
function CookFirst({ source }: { source: Source }) {
  const t = useTheme();
  const insets = useSheetInsets(source);
  const { tonight } = useTonightPick();
  const what = source === 'cookbooks' ? `${FREE_LIMITS.cookbooks} cookbooks` : source === 'recipes' ? `${FREE_LIMITS.customRecipes} of your own recipes` : `${FREE_LIMITS.imports} imported recipes`;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ flex: 1, backgroundColor: roles.bg, paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 12 }} testID="cook-first">
      <IconButton icon="close" label="Close" onPress={back} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[t.type.title1, { color: t.c.ink, textAlign: 'center' }, t.noWidows.style]} accessibilityRole="header" {...t.noWidows.props}>
          Let’s cook one first!
        </Text>
        <Text style={[t.type.body, { color: t.c.ink2, textAlign: 'center', marginTop: 8 }, t.noWidows.style]} {...t.noWidows.props}>
          {`You’ve got ${what} already. Cook one tonight and we’ll talk about more after dinner.`}
        </Text>
      </View>
      {tonight && <Button label={`Cook ${tonight.recipe.title}`} onPress={() => router.replace({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} testID="cook-first-cook" />}
      <NightTextButton label="Not now" onPress={back} style={{ marginTop: 12, alignSelf: 'center' }} />
    </View>
  );
}

function PaywallScreen() {
  const t = useTheme();
  const toast = useToast();
  const { source = 'settings', then } = useLocalSearchParams<{ source?: Source; then?: string }>();
  const insets = useSheetInsets(source);
  const { profile, pro, setPro } = useStore();

  const [plan, setPlan] = useState<PlanId>('yearly'); // default effect: the best value is preselected
  // Prices and trial lengths from the store when real purchases are on (test mode: PLANS).
  const [plans, setPlans] = useState<Record<PlanId, Plan>>(PLANS);
  useEffect(() => {
    let live = true;
    loadPlans().then((p) => live && setPlans(p));
    return () => {
      live = false;
    };
  }, []);
  // The top bar gets its ink line once the content scrolls under it; the scroll leaves room for both bars.
  const [scrolled, setScrolled] = useState(false);
  const [barH, setBarH] = useState(0);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [welcome, setWelcome] = useState(false);

  const close = () => {
    // After onboarding: straight to the recipe picked for tonight (its back button goes Home).
    if (source === 'onboarding' && then) router.replace({ pathname: '/recipe/[id]', params: { id: then } });
    else if (source === 'onboarding' || !router.canGoBack()) router.replace('/');
    else router.back();
  };

  const yearly = plans.yearly;
  const monthly = plans.monthly;
  const selected = plans[plan];
  const trial = selected.trialDays;

  const copy = headline(source, goalPhrase(profile), profile.name.trim().split(/\s+/)[0] ?? '', profile.goals[0]);
  const benefits = benefitsFor(profile);

  const buy = async () => {
    setBusy('buy');
    try {
      const ent = await purchase(plan);
      setPro(ent);
      // Day 5 of the trial: a real reminder (permission is asked now, only when a trial starts).
      if (ent.trialEndsAt) scheduleTrialReminder(ent.trialEndsAt).catch(() => {});
      haptics.success();
      setWelcome(true);
    } catch (e) {
      if (!(e instanceof PurchaseCancelled)) toast({ message: 'Purchase failed. No charge.', tone: 'warning' });
    } finally {
      setBusy(null);
    }
  };

  // What Restore found, said on the button itself for a moment (a message up top covered the title).
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(noteTimer.current), []);
  const note = (text: string) => {
    setRestoreNote(text);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setRestoreNote(null), 3000);
  };
  const onRestore = async () => {
    setRestoreNote(null);
    setBusy('restore');
    let ent: Awaited<ReturnType<typeof restore>> = null;
    try {
      ent = await restore(pro);
    } catch {
      setBusy(null);
      haptics.warning();
      note('Can’t reach the App Store');
      return;
    }
    setBusy(null);
    if (ent) {
      setPro(ent);
      toast({ message: 'Pro restored. Welcome back!', icon: 'crown' });
      close();
    } else {
      haptics.tap();
      note('Nothing to restore');
    }
  };

  const open = (url: string) => Linking.openURL(url).catch(() => toast({ message: 'Couldn’t open the link', tone: 'warning' }));

  const bar = useBottomBar();
  if (welcome) return <Welcome onDone={close} trialEndsAt={pro?.trialEndsAt ?? null} name={profile.name.trim().split(/\s+/)[0] ?? ''} benefits={benefits} />;

  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      {/* Top bar: in the layout above the scroll view, so nothing shows under it. A thin line once scrolled. */}
      <View
        onLayout={(e) => setBarH(Math.round(e.nativeEvent.layout.height))}
        style={[styles.top, { paddingTop: insets.top + 8, backgroundColor: color.butter, overflow: 'hidden', borderBottomColor: scrolled ? t.c.hairline : color.butter }]}
      >
        {/* The butter band reaches up behind the clock, like on Today. */}
        <Grain />
        <IconButton icon="close" label="Close" hint={source === 'onboarding' ? 'Continue with the free version' : undefined} onPress={close} />
        <PressableScale onPress={onRestore} style={styles.restore} accessibilityLabel={restoreNote ? `Restore purchases. ${restoreNote}` : 'Restore purchases'} accessibilityLiveRegion="polite" disabled={!!busy} testID="restore">
          <Text style={[brioType.buttonSmall, { color: t.c.ink }]} numberOfLines={1}>{busy === 'restore' ? 'Checking…' : (restoreNote ?? 'Restore')}</Text>
        </PressableScale>
      </View>
      <ScrollView
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 2)}
        scrollEventThrottle={32}
        contentContainerStyle={[styles.content, { paddingBottom: bar.space }]}
      >
        {/* The band goes on under the bar; its print carries on from the bar's. */}
        <View style={styles.band}>
          <Grain from={barH} />
          <Animated.Text entering={FadeInDown.duration(320)} style={[t.type.title1, { color: color.ink, marginTop: 4 }]} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
            {noWidow(copy.title)}
          </Animated.Text>
          <Text style={[t.type.callout, { color: color.butterInk, marginTop: 8 }]}>{copy.subtitle}</Text>
        </View>

        {/* Benefits, most relevant first */}
          <View style={[styles.card, styles.cardLift]}>
            {benefits.map((b, k) => (
              <Animated.View key={b.title} entering={FadeInDown.delay(80 * k).duration(300)} style={styles.benefit}>
                <View style={[styles.benefitIcon, { ...t.box, borderColor: t.c.hairline }]}>
                  <Icon name={b.icon} size={18} color={t.c.ink} weight="bold" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[t.type.headline, { color: t.c.ink }]}>{noWidow(b.title)}</Text>
                  <Text style={[t.type.footnote, { color: t.c.ink2, marginTop: 0 }]}>{b.detail}</Text>
                </View>
              </Animated.View>
            ))}
          </View>

        {/* Two clear choices */}
        <View style={{ gap: 16, marginTop: 24 }} accessibilityRole="radiogroup" accessibilityLabel="Choose a plan">
          <PlanCard
            id="yearly"
            selected={plan === 'yearly'}
            onPress={() => setPlan('yearly')}
            title="Yearly"
            price={`${money(yearly.price)}\u00A0/\u00A0year`}
            note={`${money(perWeek('yearly', plans))}/week${yearly.trialDays ? ` · ${nb(yearly.trialDays, 'days')} free` : ''}`}
            badge={savingsPct(yearly.price, monthly.price) > 0 ? `Save ${savingsPct(yearly.price, monthly.price)}%` : undefined}
          />
          <PlanCard
            id="monthly"
            selected={plan === 'monthly'}
            onPress={() => setPlan('monthly')}
            title="Monthly"
            price={`${money(monthly.price)}\u00A0/\u00A0month`}
            note={monthly.trialDays ? `${nb(monthly.trialDays, 'days')} free · cancel anytime` : 'Flexible, cancel anytime'}
          />
        </View>

        {/* Transparent trial timeline: knowing exactly what happens builds trust */}
        {trial > 0 && (
            <Animated.View entering={FadeIn.duration(250)} style={[styles.card, styles.cardLift]}>
              <Text style={[t.type.headline, { color: t.c.ink, marginBottom: 12 }]}>How your free trial works</Text>
              <TimelineRow icon="crown" title="Today" detail="Everything unlocked. Cook, plan and track with no limits." first />
              <TimelineRow icon="notes" title={`Day\u00A0${Math.max(1, trial - 2)}`} detail="We’ll send you a reminder that your trial is ending." />
              <TimelineRow icon="calendar" title={`Day\u00A0${trial}`} detail={`Your subscription starts at ${money(selected.price)} per ${selected.period}. Cancel before then and you pay nothing.`} last />
            </Animated.View>
        )}

        <View style={styles.links}>
          <TextButton small label="Terms" onPress={() => open(TERMS_URL)} accessibilityRole="link" accessibilityLabel="Terms of use" />
          <TextButton small label="Privacy" onPress={() => swapSheet(() => router.push('/privacy'))} accessibilityRole="link" accessibilityLabel="Privacy policy" />
          <TextButton small label="Manage subscriptions" onPress={() => open(MANAGE_SUBSCRIPTIONS_URL)} accessibilityRole="link" accessibilityLabel="Manage subscriptions" />
        </View>
        {PURCHASES_ARE_MOCK && (
          <Text style={[t.type.footnote, { color: t.c.ink3, textAlign: 'center', marginTop: 4 }]} testID="test-mode">
            Test mode: no real payment is made.
          </Text>
        )}
      </ScrollView>

      {/* Sticky purchase area: price and renewal terms are always visible next to the button */}
      <BottomBar bar={bar} direction="column" style={{ gap: 0 }}>
        <Button
          label={trial ? `Start my ${trial}-day free trial` : `Subscribe for ${money(selected.price)}/${selected.period}`}
          loading={busy === 'buy'}
          accessibilityLabel={trial ? `Start my ${trial}-day free trial, then ${money(selected.price)} per ${selected.period}` : `Subscribe for ${money(selected.price)} per ${selected.period}`}
          onPress={buy}
          disabled={busy === 'restore'}
        />
        <Text style={[t.type.footnote, { color: t.c.ink2, textAlign: 'center', marginTop: 8 }]} testID="price-terms">
          {trial
              ? `${nb(trial, 'days')} free, then ${money(selected.price)} per ${selected.period}. Renews automatically. Cancel anytime in Settings at least 24 hours before the trial ends.`
              : `Renews ${selected.period === 'year' ? 'yearly' : 'monthly'}. Cancel anytime in Settings.`}
        </Text>
        {/* The app's one link style (cream, underlined). */}
        <NightTextButton label={source === 'onboarding' ? 'Continue with the free version' : 'Not now'} small onPress={close} style={styles.free} testID="paywall-not-now" />
      </BottomBar>
    </View>
  );
}

/** The onboarding headline and its subtitle, by the goal picked there (each says what Pro adds for it). */
const GOAL_COPY: Partial<Record<Goal, { line: string; subtitle: string }>> = {
  muscle: { line: 'hit your protein goals with food you love', subtitle: 'Import high-protein recipes from TikTok and anywhere, cook them step by step, and track protein if you like.' },
  save: { line: 'cook more and spend less', subtitle: 'Plan the week, shop once and waste less, with every recipe you save in one place.' },
  healthier: { line: 'healthy dinners that actually taste good', subtitle: 'Save healthy recipes from anywhere and cook them step by step. Calorie and protein goals are there if you want them.' },
  home: { line: 'dinner sorted every night', subtitle: 'Save every recipe you find, from TikTok to blogs, and keep them in as many cookbooks as you like.' },
  learn: { line: 'learn to cook one easy win at a time', subtitle: 'Import the recipes you want to try and cook them step by step, with timers built in.' },
};

function headline(source: Source, goal: string, name: string, goalId?: Goal): { title: string; subtitle: string } {
  switch (source) {
    case 'onboarding': {
      const copy = goalId ? GOAL_COPY[goalId] : undefined;
      if (copy) return { title: name ? `${name}, ${copy.line}` : copy.line.charAt(0).toUpperCase() + copy.line.slice(1), subtitle: copy.subtitle };
      return {
        title: name ? `${name}, save every recipe you find` : 'Save every recipe you find',
        subtitle: `The free version includes ${FREE_LIMITS.imports} imports. Pro imports without limits and adds the tools to help you ${goal}.`,
      };
    }
    case 'imports':
      return { title: 'Import without limits', subtitle: `You’ve used your ${FREE_LIMITS.imports} free imports. Pro imports as many recipes as you like from TikTok, YouTube, Instagram and any website.` };
    case 'recipes':
      return { title: 'Keep every recipe you love', subtitle: `You’ve written ${FREE_LIMITS.customRecipes} recipes by hand, the free limit. Pro saves as many as you like.` };
    case 'cookbooks':
      return { title: 'Organize without limits', subtitle: `The free version holds ${FREE_LIMITS.cookbooks} cookbooks. Pro lets you make as many as you need.` };
    case 'goals':
      return { title: 'Set goals you can see', subtitle: 'Set daily protein and calorie targets and see them on every recipe.' };
    default:
      return { title: 'Cook with everything unlocked', subtitle: 'Unlimited recipe imports from TikTok, YouTube, Instagram and any website, with step-by-step Cook Mode and meal planning.' };
  }
}

/**
 * One plan: radio on the left (centered); then the name (and a badge on the right), the price big,
 * and a muted line. White with a hairline; selected: an ink border.
 */
function PlanCard({ id, selected, onPress, title, price, note, badge }: { id: PlanId; selected: boolean; onPress: () => void; title: string; price: string; note: string; badge?: string }) {
  const t = useTheme();
  return (
      <PressableScale
        onPress={onPress}
        haptic="select"
        accessibilityRole="radio"
        aria-checked={selected}
        accessibilityLabel={`${title} plan, ${price}. ${note}${badge ? `. ${badge}` : ''}`}
        testID={`plan-${id}`}
        style={[styles.plan, { backgroundColor: t.c.surface, borderColor: selected ? t.c.ink : t.c.hairline }]}
      >
        <View style={[styles.radio, { borderColor: selected ? t.c.ink : t.c.ink3 }]}>
          {selected && <View style={[styles.radioDot, { backgroundColor: t.c.ink }]} />}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.planTop}>
            <Text style={[t.type.headline, { color: t.c.ink, flex: 1 }]}>{title}</Text>
            {badge && <Chip label={badge} good />}
          </View>
          <Text style={[styles.planPrice, { color: t.c.ink }]}>{price}</Text>
          <Text style={[t.type.footnote, { color: t.c.ink2 }]}>{note}</Text>
        </View>
      </PressableScale>
  );
}

/**
 * One step of the trial timeline. Every icon is a 44pt circle with an ink border (Today sunshine,
 * the rest white). A 3pt ink line runs from the center of each icon to the next, unbroken.
 */
function TimelineRow({ icon, title, detail, first, last }: { icon: IconName; title: string; detail: string; first?: boolean; last?: boolean }) {
  const t = useTheme();
  return (
    <View style={styles.tlRow}>
      <View style={styles.tlRail}>
        {!last && <View style={[styles.tlLine, { backgroundColor: t.c.hairline }]} />}
        <View style={[styles.tlDot, { backgroundColor: first ? t.c.ink : t.c.surface }]}>
          <Icon name={icon} size={18} color={first ? roles.onBrand : t.c.ink} weight="bold" />
        </View>
      </View>
      <View style={{ flex: 1, paddingTop: 4, paddingBottom: last ? 0 : 18 }}>
        <Text style={[t.type.callout, { color: t.c.ink, ...t.fonts.semibold }]}>{title}</Text>
        <Text style={[t.type.footnote, { color: t.c.ink2, marginTop: 0 }]}>{detail}</Text>
      </View>
    </View>
  );
}

/** Peak-end: the purchase ends on a happy, celebrated moment. */
function Welcome({ onDone, trialEndsAt, name, benefits }: { onDone: () => void; trialEndsAt: string | null; name: string; benefits: { icon: IconName; title: string }[] }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const bar = useBottomBar();
  const reduceMotion = useReducedMotion();
  const ends = trialEndsAt ? new Date(trialEndsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : null;
  // Peak-end: a soft sunshine page, a confetti burst, the crown drops in once (a soft spring that
  // settles without bouncing) and stays still, then what's now unlocked.
  const crownIn = reduceMotion ? FadeIn.duration(200) : FadeInDown.springify(600).dampingRatio(1).delay(120);
  const row = (i: number) => (reduceMotion ? FadeIn.duration(200) : FadeInDown.duration(320).delay(500 + i * 120));
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      {!reduceMotion && <ConfettiBurst count={36} />}
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 48, paddingHorizontal: t.layout.screen, paddingBottom: bar.space, alignItems: 'center' }}>
        <Animated.View entering={crownIn}>
            <View style={[styles.crown, { backgroundColor: t.c.surface, borderColor: t.c.hairline }]}>
              <Icon name="crown" size={54} color={t.c.brand} weight="bold" />
            </View>
        </Animated.View>
        <Text style={[t.type.display, { color: t.c.ink, textAlign: 'center', marginTop: 20 }]} accessibilityRole="header">
          {noWidow(name ? `Welcome to Pro, ${name}!` : 'Welcome to Pro!')}
        </Text>
        <Text style={[t.type.body, { color: t.c.ink, textAlign: 'center', marginTop: 8, maxWidth: 330 }]} testID="welcome-trial">
          {ends ? `Your free trial runs until ${ends}. We’ll remind you before it ends.` : 'Everything is unlocked. Happy cooking!'}
        </Text>
        <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 32 }}>
          {benefits.slice(0, 3).map((b, i) => (
            <Animated.View key={b.title} entering={row(i)}>
              <View style={[styles.unlocked]}>
                <View style={[styles.unlockedIcon, t.box]}>
                  <Icon name={b.icon} size={18} color={t.c.ink} weight="bold" />
                </View>
                <Text style={[t.type.headline, { color: t.c.ink, flex: 1 }]}>{b.title}</Text>
                <Icon name="check" size={18} color={t.c.ink} weight="bold" />
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
      <BottomBar bar={bar}>
        <Button label="Start cooking" icon="pot" kind="dark" onPress={onDone} style={{ flex: 1 }} testID="welcome-start" />
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  crown: { width: 112, height: 112, borderRadius: radii.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  unlocked: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radii.card, paddingHorizontal: 16, paddingVertical: 12 },
  unlockedIcon: { width: 36, height: 36, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  // Above the scroll content, solid white, so nothing shows through it.
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  restore: { minHeight: 44, minWidth: 64, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 8 },
  band: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 22, backgroundColor: color.butter, overflow: 'hidden' },
  content: { paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { gap: 20 },
  cardLift: { marginTop: 32 },
  // Icons line up with the top of the title, not the middle of the block.
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  benefitIcon: { width: 40, height: 40, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: radii.card, borderWidth: 1.5, borderCurve: 'continuous' },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planPrice: { ...typography.figure },
  radio: { width: 26, height: 26, borderRadius: radii.full, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: radii.full },
  tlRow: { flexDirection: 'row', gap: 16 },
  tlRail: { width: 44, alignItems: 'center' },
  tlDot: { width: 44, height: 44, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  // From this icon's center down past the row's end into the next row, to the next icon's center.
  tlLine: { position: 'absolute', top: 22, bottom: -22, width: 2, left: 21 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 16, flexWrap: 'wrap' },
  free: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
