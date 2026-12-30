/**
 * Pro paywall. Persuasive, never deceptive.
 *
 * ONE design everywhere (welcome quiz, Settings, free limits): onboarding/plan/Paywall. This route adds the gate
 * (value before money), why a limit opened it, and the celebration after a purchase (peak-end rule).
 *
 * Deliberately NOT used (App Store guideline 3.1.2, EU consumer law, and they backfire):
 * fake timers or scarcity, invented reviews or user counts, guilt-tripping copy,
 * hidden or delayed close buttons, hidden prices or renewal terms.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../components/Icon';
import { BottomBar, useBottomBar } from '../components/BottomBar';
import { Button } from '../components/ui';
import { Paywall as OnePaywall } from '../components/onboarding/plan/Paywall';
import { benefitsFor } from '../data/onboarding';
import { noWidow } from '../lib/text';
import { useProGate, type PaywallSource } from '../lib/pro';
import { useTonightPick } from '../lib/tonightPick';
import { TextButton as NightTextButton } from '../components/night';
import { FREE_LIMITS, useStore } from '../state/store';
import { radii, roles, useTheme } from '../theme';
import { IconButton } from '../components/ui/IconButton';

type Source = PaywallSource;

export default function Paywall() {
  const { source = 'settings', then } = useLocalSearchParams<{ source?: Source; then?: string }>();
  const { offerPro, isPro } = useProGate();
  // Value before money: nothing about Pro until your first "Dinner's served".
  if (!offerPro && !isPro) {
    if (source === 'onboarding') return <Redirect href={then ? { pathname: '/recipe/[id]', params: { id: then } } : '/'} />;
    return <CookFirst source={source} />;
  }
  return <PaywallRoute />;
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

function PaywallRoute() {
  const { source = 'settings', then } = useLocalSearchParams<{ source?: Source; then?: string }>();
  const { profile } = useStore();
  const [welcome, setWelcome] = useState<{ trialEndsAt: string | null } | null>(null);
  const first = profile.name.trim().split(/\s+/)[0] ?? '';
  const close = () => {
    // After onboarding: straight to the recipe picked for tonight (its back button goes Home).
    if (source === 'onboarding' && then) router.replace({ pathname: '/recipe/[id]', params: { id: then } });
    else if (source === 'onboarding' || !router.canGoBack()) router.replace('/');
    else router.back();
  };
  if (welcome) return <Welcome onDone={close} trialEndsAt={welcome.trialEndsAt} name={first} benefits={benefitsFor(profile)} />;
  // The one paywall design, the same as in the welcome quiz. A free limit says why it opened.
  const copy = source === 'settings' || source === 'onboarding' ? null : headline(source);
  return (
    <OnePaywall
      name={first}
      title={copy?.title}
      subtitle={copy?.subtitle}
      sheet={Platform.OS === 'ios' && source !== 'onboarding'}
      onDone={close}
      onBought={(trialEndsAt) => setWelcome({ trialEndsAt })}
    />
  );
}

function headline(source: Source): { title: string; subtitle: string } {
  switch (source) {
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
});
