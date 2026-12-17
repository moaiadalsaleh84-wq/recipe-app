/**
 * Home: your name and streak, the import bar, tonight, then Your recipes.
 *   the Tonight card   the pick (photo, title, "Cook tonight"); or
 *                      after 7 pm with a streak to keep: quick dinners, or log leftovers; or
 *                      dinner cooked (or leftovers logged): "Tonight's done" and tomorrow's recipe
 *   leftovers          from "I'm eating leftovers": log them, use a freeze, or cook after all
 * The weekly challenge is a small row at the bottom; once there's a reward to claim it moves to the top.
 */
import { router } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../components/Icon';
import { Bar, Divider, MonoLabel, SwapNumber, TextButton } from '../../../components/night';
import { YourRecipes } from '../../../components/home/YourRecipes';
import { PhotoFrame } from '../../../components/PhotoFrame';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import type { Recipe } from '../../../data/mock';
import { timeLabel } from '../../../data/onboarding';
import { askReminderPermission } from '../../../lib/dinnerReminders';
import { useFocusedValue } from '../../../lib/useFocusedValue';
import { useCopiedLink } from '../../../lib/copiedLink';
import { withProfiler } from '../../../lib/devProfiler';
import { haptics } from '../../../lib/haptics';
import { showPaywall, useProGate } from '../../../lib/pro';
import { isoWeek } from '../../../lib/progress';
import { prefetchHero } from '../../../lib/prefetch';
import { pushOnce } from '../../../lib/pushOnce';
import { PRESS } from '../../../motion';
import { recapFor, recapWeek } from '../../../lib/recap';
import { AT_RISK_HOUR, lastNightsDinner, rescueDinners, rescueNote } from '../../../lib/tonight';
import { useTomorrowDinner, useTonightPick } from '../../../lib/tonightPick';
import { useNow, useStats } from '../../../state/stats';
import { useStore } from '../../../state/store';
import { shade, useTheme, typography, radii } from '../../../theme';
import { Chip } from '../../../components/ui/Chip';
import { PressableScale } from '../../../components/ui/PressableScale';
import { Button } from '../../../components/ui/Button';

const openRecipe = (id: string) => pushOnce({ pathname: '/recipe/[id]', params: { id } });
const startCooking = (id: string) => pushOnce({ pathname: '/cook/[id]', params: { id } });

function HomeScreen() {
  const now = useNow();
  const stats = useStats(now);
  const [leftovers, setLeftovers] = useState(false);
  const atRisk = stats.streak > 0 && !stats.todaySafe && now.getHours() >= AT_RISK_HOUR;
  useWeeklyRecap();
  // Leftovers only make sense while today still needs saving.
  const inLeftovers = leftovers && !stats.todaySafe;
  return (
    <View style={{ flex: 1 }}>
      {inLeftovers ? <LeftoversView now={now} onBack={() => setLeftovers(false)} /> : <HomeView now={now} atRisk={atRisk} onLeftovers={() => setLeftovers(true)} />}
    </View>
  );
}

/**
 * Opens the weekly recap once per week: on the first Home visit of a new week (for last week), or
 * from Sunday 6 pm (for this week), when at least one dinner was cooked that week.
 */
function useWeeklyRecap() {
  const { cooked, fun } = useStore();
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    const monday = recapWeek(new Date());
    const key = isoWeek(monday).key;
    if (fun.recapsSeen?.includes(key)) return;
    if (recapFor(cooked, monday, false).dinners === 0) return;
    // A moment after Home appears so you see where you are first. (Marked as asked only
    // when it opens: if the data changes before that, the timer restarts instead of being lost.)
    const id = setTimeout(() => {
      asked.current = true;
      router.push('/recap');
    }, 800);
    return () => clearTimeout(id);
  }, [cooked, fun.recapsSeen]);
}

/* ------------------------------------------------------------------ */
/* The page                                                             */
/* ------------------------------------------------------------------ */

function HomeView({ now, atRisk, onLeftovers }: { now: Date; atRisk: boolean; onLeftovers: () => void }) {
  const { profile } = useStore();
  const stats = useStats(now);
  const [shift, setShift] = useState(0);
  const { tonight } = useTonightPick(shift);
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  const done = stats.cookedToday || stats.leftoversToday;
  const another = () => {
    haptics.select();
    setShift((n) => n + 1);
  };
  const { challenge, challengeClaimed } = stats;
  const claim = challenge.complete && !challengeClaimed;
  // Tonight's dinner fills the top of the screen (shorter on a small phone, so its name and button show too).
  const { width, height } = useWindowDimensions();
  const heroHeight = Math.round(Math.min(width * 1.12, height * 0.5));
  const pick = !done && !atRisk ? tonight?.recipe : undefined;
  const title = done ? (firstName ? `Hi, ${firstName}` : 'Hi there') : firstName ? `What’s for dinner, ${firstName}?` : 'What’s for dinner?';

  return (
    <TabScreen
      title="Home"
      headerTop={<HomeTop onPhoto={!!pick} />}
      hero={pick ? { height: heroHeight, node: <TonightPhoto recipe={pick} height={heroHeight} /> } : undefined}
      header={<HomeTitle title={title} />}
      scrollToTopTab="(recipes)"
      onRefresh={done || atRisk ? undefined : async () => another()}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {claim ? <ChallengeRow done={challenge.done} goal={challenge.goal} claim /> : null}
      {done ? <TonightDone /> : atRisk ? <TonightAtRisk now={now} onLeftovers={onLeftovers} /> : pick ? <Tonight recipe={pick} onAnother={another} /> : null}
      <CopiedLink />
      {done ? <ReminderAsk /> : null}
      <YourRecipes />
      <ImportBlock />
      {claim ? null : <ChallengeRow done={challenge.done} goal={challenge.goal} />}
    </TabScreen>
  );
}

/** Home's top: your avatar (opens Profile) on the left, the streak on the right (only once it's 1 or more). */
function HomeTop({ onPhoto }: { onPhoto: boolean }) {
  const t = useTheme();
  const { profile } = useStore();
  const { streak } = useStats();
  const shownStreak = useFocusedValue(streak);
  const initial = profile.name.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase();
  return (
      <View style={styles.topRow}>
        <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={4} style={[styles.avatar, { backgroundColor: onPhoto ? t.c.surface : t.c.ink }]} testID="home-avatar">
          {/* Your own initial (from your name in Profile). No name yet: a person. */}
          {initial ? <Text style={[styles.avatarText, { color: onPhoto ? t.c.ink : t.c.onBrand }]}>{initial}</Text> : <Icon name="person" size={19} color={onPhoto ? t.c.ink : t.c.onBrand} />}
        </PressableScale>
        <View style={{ flex: 1 }} />
        {streak >= 1 && (
          <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel={`${streak} day streak. Open your profile`} style={[styles.streak, onPhoto && styles.streakOnPhoto]} hitSlop={6} testID="home-streak">
            {/* On a photo: a soft dark, blurred pill, so it reads on any picture. */}
            {onPhoto && <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />}
            {onPhoto && <View style={[StyleSheet.absoluteFill, { backgroundColor: shade(0.42) }]} />}
            <Icon name="flameFill" size={15} color={t.night.saffron} />
            <Text style={[typography.cardTitle, { color: onPhoto ? t.c.onBrand : t.c.ink }]} numberOfLines={1}>{`${shownStreak}-day streak`}</Text>
          </PressableScale>
        )}
      </View>
  );
}

function HomeTitle({ title }: { title: string }) {
  const t = useTheme();
  return (
    <Text style={[t.type.largeTitle, { color: t.colors.label, marginTop: 22, marginBottom: 8 }, t.noWidows.style]} accessibilityRole="header" {...t.noWidows.props}>
      {title}
    </Text>
  );
}

/** A link you just copied, offered as one tap. */
function CopiedLink() {
  const toast = useToast();
  const { offer, take } = useCopiedLink();
  const takeLink = async () => {
    const link = await take();
    if (link) router.push({ pathname: '/import', params: { url: link, auto: '1' } });
    else toast({ message: 'Couldn’t read the link', tone: 'warning' });
  };
  return offer ? <Chip label="Import the link you copied?" icon="paste" toggle={false} onPress={() => void takeLink()} style={styles.copied} testID="home-copied" /> : null;
}

/** Where recipes come in: paste a link, or write your own. */
function ImportBlock() {
  const t = useTheme();
  const { canImport, canAddRecipe } = useProGate();
  return (
    <View style={styles.import}>
      <Text style={[t.type.title2, { color: t.colors.label }]} accessibilityRole="header">
        Found a recipe online?
      </Text>
      <Text style={[t.type.callout, t.noWidows.style, { color: t.colors.secondaryLabel, marginTop: 8 }]} {...t.noWidows.props}>
        Paste a TikTok, Instagram or website link and it becomes a recipe you can cook.
      </Text>
      <View style={styles.acts}>
        <Button kind="dark" label="Paste a link" fit={false} onPress={() => (canImport ? router.push('/import') : showPaywall('imports'))} accessibilityLabel="Import a recipe. Paste a TikTok, Instagram or recipe link" testID="home-import" />
        <TextButton label="Write your own" color={t.colors.secondaryLabel} onPress={() => (canAddRecipe ? router.push('/recipe/new') : showPaywall('recipes'))} style={styles.act} testID="home-write" />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Tonight                                                              */
/* ------------------------------------------------------------------ */

/** Tonight's dinner fills the top of the page. Tap it to open the recipe. */
function TonightPhoto({ recipe, height }: { recipe: Recipe; height: number }) {
  useEffect(() => prefetchHero(recipe), [recipe]);
  return (
    <PressableScale onPress={() => openRecipe(recipe.id)} scaleTo={PRESS.card} accessibilityRole="button" accessibilityLabel={`Tonight’s pick: ${recipe.title}, ${recipe.minutes} min, ${recipe.difficulty}. Open the recipe`} style={{ width: '100%', height }} testID="home-photo">
      <PhotoFrame hero radius={0} iconSize={64} recipe={recipe} style={StyleSheet.absoluteFill} />
      {/* Behind the clock, your avatar and the streak. */}
      <LinearGradient pointerEvents="none" colors={[shade(0.42), shade(0)]} style={styles.photoShade} />
    </PressableScale>
  );
}

/** Under the photo: its name, big, and the one button. "Show another" (or pulling down) gives another idea. */
function Tonight({ recipe, onAnother }: { recipe: Recipe; onAnother: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.tonight} testID="home-tonight">
      <Text style={[t.type.callout, { color: t.colors.secondaryLabel }]}>Tonight</Text>
      <Text style={[t.type.largeTitle, t.noWidows.balanced, { color: t.colors.label, marginTop: 4 }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header" {...t.noWidows.props}>
        {recipe.title}
      </Text>
      <Text style={[t.type.callout, { color: t.colors.secondaryLabel, marginTop: 6 }]}>{`${recipe.minutes} min · ${recipe.difficulty}`}</Text>
      <View style={styles.acts}>
        <Button label="Cook tonight" haptic="medium" onPress={() => startCooking(recipe.id)} fit={false} testID="home-cook" />
        <TextButton label="Show another" color={t.colors.secondaryLabel} onPress={onAnother} style={styles.act} testID="home-another" />
      </View>
    </View>
  );
}

/** Dinner's cooked (or leftovers logged): one small line, then tomorrow's recipe as a normal row. */
function TonightDone() {
  const t = useTheme();
  const { streak } = useStats();
  const next = useTomorrowDinner();
  return (
    <View style={styles.doneCard} testID="home-done">
      <View style={styles.doneRow} accessible accessibilityLabel={`Tonight’s done. ${streak}-day streak`}>
        <Icon name="checkCircle" size={24} color={t.night.green} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.headline, { color: t.colors.label }]} numberOfLines={1}>
            Tonight’s done
          </Text>
          {streak > 0 && (
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]} numberOfLines={1}>
              {`${streak}-day streak`}
            </Text>
          )}
        </View>
      </View>
      {next && (
        <>
          <Divider />
          <PressableScale onPress={() => openRecipe(next.recipe.id)} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${next.recipe.title}. Open the recipe`} style={styles.tomorrowRow} testID="home-tomorrow">
            <PhotoFrame recipe={next.recipe} radius={12} square iconSize={18} style={styles.thumb} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.headline, { color: t.colors.label }]} numberOfLines={1}>
                {next.recipe.title}
              </Text>
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
                {`Tomorrow · ${next.recipe.minutes} min`}
              </Text>
            </View>
            <Icon name="chevronRight" size={14} color={t.colors.secondaryLabel} />
          </PressableScale>
        </>
      )}
    </View>
  );
}

/**
 * After your first dinner Home asks, once, whether you want a nudge about dinner. Reminders are off
 * until you say yes (here or on the Reminder screen).
 */
function ReminderAsk() {
  const t = useTheme();
  const toast = useToast();
  const { fun, profile, setProfile, markReminderAsked } = useStore();
  const { mealsCooked } = useStats();
  if (fun.askedReminder || profile.reminder?.enabled || mealsCooked < 1) return null;
  const time = profile.reminder?.time ?? profile.dinnerTime ?? '17:00';
  const yes = async () => {
    const reminder = { time, tone: profile.reminder?.tone ?? ('cheeky' as const) };
    // It's on with the tap; off again if notifications turn out not to be allowed.
    setProfile({ reminder: { ...reminder, enabled: true } });
    markReminderAsked();
    const granted = (await askReminderPermission()) || Platform.OS === 'web';
    if (!granted) setProfile({ reminder: { ...reminder, enabled: false } });
    if (granted) {
      haptics.success();
      toast({ message: `Reminder set for ${timeLabel(time)}`, icon: 'bell' });
    } else toast({ message: 'Turn on notifications in Settings', tone: 'warning' });
  };
  return (
    <View style={styles.askCard} testID="reminder-ask">
      <Text style={[t.type.headline, { color: t.colors.label }, t.noWidows.style]} {...t.noWidows.props}>
        {`Want a dinner reminder at ${timeLabel(time)}?`}
      </Text>
      <View style={styles.askButtons}>
        <Button kind="secondary" size="small" label="Yes, remind me" icon="bell" iconColor={t.night.sky} onPress={() => void yes()} style={{ flex: 1 }} testID="reminder-ask-yes" />
        <TextButton label="Not now" onPress={markReminderAsked} testID="reminder-ask-no" />
      </View>
    </View>
  );
}

/** The weekly challenge, small: "5 dinners this week" with its bar. With a reward to claim: tap to claim it. */
function ChallengeRow({ done, goal, claim = false }: { done: number; goal: number; claim?: boolean }) {
  const t = useTheme();
  // It changes and grows once you're back on Home to see it.
  const shownDone = useFocusedValue(done);
  const row = (
    <View style={[styles.challenge, { marginTop: claim ? 18 : 40 }, claim && [styles.claim, { backgroundColor: t.night.tint }]]} testID={claim ? 'challenge-claim' : 'challenge-row'}>
      <Icon name="trophy" filled={claim} size={20} color={claim ? t.night.saffron : t.colors.secondaryLabel} />
      <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {claim ? 'Challenge done! Claim it' : `${goal} dinners this week`}
      </Text>
      {claim ? (
        <Icon name="chevronRight" size={14} color={t.colors.label} />
      ) : (
        <>
          <Bar value={Math.min(1, shownDone / goal)} color={t.c.ink} height={6} delay={300} style={{ width: 56 }} />
          <SwapNumber style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{`${Math.min(shownDone, goal)}/${goal}`}</SwapNumber>
        </>
      )}
    </View>
  );
  return claim ? (
    <PressableScale onPress={() => router.push('/challenge')} accessibilityRole="button" accessibilityLabel="Weekly challenge done. Claim your reward">
      {row}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={`Weekly challenge: ${Math.min(done, goal)} of ${goal} dinners cooked`}>
      {row}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Streak at risk                                                       */
/* ------------------------------------------------------------------ */

function TonightAtRisk({ now, onLeftovers }: { now: Date; onLeftovers: () => void }) {
  const t = useTheme();
  const { allRecipes, pantry, profile } = useStore();
  const { streak } = useStats(now);
  const rescue = rescueDinners(allRecipes, pantry, profile.diets);
  return (
    <View style={{ marginTop: 18 }}>
      <View style={styles.riskCard} testID="streak-at-risk">
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.title2, { color: t.colors.label }]}>{`Keep your ${streak}-day streak`}</Text>
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 6 }]}>Cook something quick before midnight. Leftovers count too.</Text>
        </View>
      </View>

      <MonoLabel color={t.colors.label} style={{ marginTop: 20, marginBottom: 10 }}>{`Quick dinners · Under ${rescue.limit} min`}</MonoLabel>
      {rescue.list.map(({ recipe, have, needed }) => (
        <View key={recipe.id}>
          <Divider />
          <PressableScale onPress={() => openRecipe(recipe.id)} accessibilityRole="button" style={[styles.rescueRow]}>
            <PhotoFrame radius={12} recipe={recipe} square style={styles.thumb} />
            {/* The whole title (two lines), and the at-home count under it, never squeezing it. */}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.title3, { color: t.colors.label }]} numberOfLines={2}>
                {recipe.title}
              </Text>
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
                {rescueNote(recipe)}
              </Text>
              {have > 0 && (
                <Text style={[t.type.subhead, { color: have >= needed ? t.night.green : t.colors.secondaryLabel, ...t.fonts.semibold }]} numberOfLines={1}>
                  {have} of {needed} at home
                </Text>
              )}
            </View>
          </PressableScale>
        </View>
      ))}
      <Button kind="secondary" label="I’m eating leftovers" onPress={onLeftovers} style={{ marginTop: 14 }} testID="eating-leftovers" />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Leftovers night                                                      */
/* ------------------------------------------------------------------ */

function LeftoversView({ now, onBack }: { now: Date; onBack: () => void }) {
  const t = useTheme();
  const toast = useToast();
  const { cooked, getRecipe, logLeftovers, spendFreeze } = useStore();
  const { streak, freezesLeft } = useStats(now);
  const last = lastNightsDinner(cooked, getRecipe, now);
  const next = streak + 1;
  return (
    <TabScreen title="Tonight" scrollToTopTab="(recipes)" contentContainerStyle={{ alignItems: 'stretch' }}>
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center' }]}>Leftovers count.</Text>
        <Text style={[t.type.body, styles.centerBody, { color: t.colors.label }, t.noWidows.style]} {...t.noWidows.props}>
          {last ? `${last.label} keeps your ${next}-day streak going.` : `Leftovers keep your ${next}-day streak going.`}
        </Text>
      </View>
      <Button
        label="Log leftovers"
        style={{ marginTop: 28 }}
        testID="log-leftovers"
        onPress={() => {
          logLeftovers(last?.recipe.id);
          toast({ message: `Logged. That’s a ${next}-day streak!`, icon: 'flameFill' });
        }}
      />
      <Button
        kind="secondary"
        icon="snowflake"
        iconColor={t.night.sky}
        label={freezesLeft > 0 ? `Night out? Use a freeze (${freezesLeft} left)` : 'No freeze left this week'}
        disabled={freezesLeft === 0}
        style={{ marginTop: 12 }}
        testID="use-freeze"
        onPress={() => {
          spendFreeze();
          toast({ message: `Freeze used. ${streak}-day streak safe.`, icon: 'snowflake', tone: 'info' });
        }}
      />
      <TextButton label="Actually, let’s cook" onPress={onBack} style={{ marginTop: 14 }} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingLeft: 10 },
  streakOnPhoto: { paddingHorizontal: 13, borderRadius: radii.chip, overflow: 'hidden' },
  avatar: { width: 40, height: 40, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...typography.headline },
  import: { marginTop: 48 },
  copied: { alignSelf: 'flex-start', marginTop: 16 },
  photoShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  tonight: { marginTop: 22 },
  // One main button with a quiet choice beside it, each on one line.
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 20 },
  act: { flexShrink: 0 },
  doneCard: { marginTop: 10 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 10 },
  tomorrowRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  challenge: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  claim: { paddingHorizontal: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  askCard: { marginTop: 24, gap: 12 },
  askButtons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  riskCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rescueRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  thumb: { width: 52, height: 52 },
  centerBody: { textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },
});

export default withProfiler('Home', HomeScreen);
