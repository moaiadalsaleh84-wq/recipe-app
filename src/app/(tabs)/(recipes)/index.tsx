/**
 * Home: your name and streak, the import bar, tonight, then Your recipes.
 *   the Tonight card   the pick (photo, title, "Cook tonight"); or
 *                      after 7 pm with a streak to keep: quick dinners, or log leftovers; or
 *                      dinner cooked (or leftovers logged): "Tonight's done" and tomorrow's recipe
 *   leftovers          from "I'm eating leftovers": log them, use a freeze, or cook after all
 * The weekly challenge is a small row at the bottom; once there's a reward to claim it moves to the top.
 */
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../../components/Icon';
import { Bar, CountUp, Divider, MonoLabel, RoundButton, SwapNumber, TextButton } from '../../../components/night';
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
import { recapFor, recapWeek } from '../../../lib/recap';
import { AT_RISK_HOUR, lastNightsDinner, rescueDinners, rescueNote } from '../../../lib/tonight';
import { useTomorrowDinner, useTonightPick } from '../../../lib/tonightPick';
import { useNow, useStats } from '../../../state/stats';
import { useStore } from '../../../state/store';
import { card as cardLook, shade, useTheme, typography, radii } from '../../../theme';
import { Chip } from '../../../components/ui/Chip';
import { PressableScale } from '../../../components/ui/PressableScale';
import { Button } from '../../../components/ui/Button';

const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });
const startCooking = (id: string) => router.push({ pathname: '/cook/[id]', params: { id } });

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
  const title = done ? (firstName ? `Hi, ${firstName}` : 'Hi there') : firstName ? `What’s for dinner, ${firstName}?` : 'What’s for dinner?';

  return (
    <TabScreen
      title="Home"
      headerTop={<HomeTop />}
      header={<HomeTitle title={title} />}
      scrollToTopTab="(recipes)"
      onRefresh={done || atRisk ? undefined : async () => another()}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <ImportBar />
      {claim ? <ChallengeRow done={challenge.done} goal={challenge.goal} claim /> : null}
      {done ? <TonightDone /> : atRisk ? <TonightAtRisk now={now} onLeftovers={onLeftovers} /> : tonight ? <TonightCard recipe={tonight.recipe} onAnother={another} /> : null}
      {done ? <ReminderAsk /> : null}
      <YourRecipes />
      {claim ? null : <ChallengeRow done={challenge.done} goal={challenge.goal} />}
    </TabScreen>
  );
}

/** Home's top: your avatar (opens Profile) on the left, the streak on the right (only once it's 1 or more). */
function HomeTop() {
  const t = useTheme();
  const { profile } = useStore();
  const { streak } = useStats();
  const shownStreak = useFocusedValue(streak);
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  return (
      <View style={styles.topRow}>
        <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={4} style={[styles.avatar, { backgroundColor: t.night.lilac }]} testID="home-avatar">
          <Text style={[styles.avatarText, { color: t.night.onBright }]}>{(firstName[0] ?? '·').toUpperCase()}</Text>
        </PressableScale>
        <View style={{ flex: 1 }} />
        {streak >= 1 && (
          <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel={`${streak} day streak. Open your profile`} style={styles.streak} hitSlop={6} testID="home-streak">
            <Icon name="flameFill" size={17} color={t.night.saffron} />
            <CountUp to={shownStreak} delay={350} style={[typography.headline, { color: t.night.text }]} />
          </PressableScale>
        )}
      </View>
  );
}

function HomeTitle({ title }: { title: string }) {
  const t = useTheme();
  return (
    <Text style={[t.type.largeTitle, { color: t.colors.label, marginTop: 14, marginBottom: 14 }, t.noWidows.style]} accessibilityRole="header" {...t.noWidows.props}>
      {title}
    </Text>
  );
}

/** Where recipes come in: looks like a field, opens Import. A copied link is offered as one tap under it. */
function ImportBar() {
  const t = useTheme();
  const toast = useToast();
  const { canImport } = useProGate();
  const { offer, take } = useCopiedLink();
  const open = () => (canImport ? router.push('/import') : showPaywall('imports'));
  const takeLink = async () => {
    const link = await take();
    if (link) router.push({ pathname: '/import', params: { url: link, auto: '1' } });
    else toast({ message: 'Couldn’t read the link', tone: 'warning' });
  };
  return (
    <View>
      <PressableScale onPress={open} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Import a recipe. Paste a TikTok, Instagram or recipe link" style={styles.importBar} testID="home-import">
        <Icon name="link" size={20} color={t.colors.secondaryLabel} />
        <Text style={[t.type.callout, { color: t.colors.secondaryLabel, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          Paste a TikTok, Instagram or recipe link
        </Text>
      </PressableScale>
      {offer && <Chip label="Import the link you copied?" icon="paste" toggle={false} onPress={() => void takeLink()} style={styles.copied} testID="home-copied" />}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Tonight                                                              */
/* ------------------------------------------------------------------ */

/** Tonight's pick: one big photo with the title on it and one button. The round button (or pulling down) gives another idea. */
function TonightCard({ recipe, onAnother }: { recipe: Recipe; onAnother: () => void }) {
  const t = useTheme();
  const white = t.night.onBright;
  return (
    <View style={styles.tonight} testID="home-tonight">
      <PressableScale onPress={() => openRecipe(recipe.id)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Tonight’s pick: ${recipe.title}, ${recipe.minutes} min, ${recipe.difficulty}. Open the recipe`} style={StyleSheet.absoluteFill}>
        <PhotoFrame radius={0} recipe={recipe} style={StyleSheet.absoluteFill} />
        <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.5), shade(0.86)]} locations={[0, 0.45, 1]} style={styles.tonightShade} />
        <View style={styles.tonightText}>
          <Text style={[t.type.title2, { color: white }, t.noWidows.balanced]} numberOfLines={2} {...t.noWidows.props}>
            {recipe.title}
          </Text>
        </View>
      </PressableScale>
      <View style={styles.tonightRow} pointerEvents="box-none">
        <Text style={[t.type.headline, { color: white, flexShrink: 1 }]} numberOfLines={1} pointerEvents="none">
          {`${recipe.minutes} min · ${recipe.difficulty}`}
        </Text>
        <Button label="Cook tonight" onPress={() => startCooking(recipe.id)} fit={false} testID="home-cook" />
      </View>
      <RoundButton icon="shuffle" label="Another idea" onPhoto onPress={onAnother} style={styles.another} />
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
          <PressableScale onPress={() => openRecipe(next.recipe.id)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${next.recipe.title}. Open the recipe`} style={styles.tomorrowRow} testID="home-tomorrow">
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
    const granted = (await askReminderPermission()) || Platform.OS === 'web';
    setProfile({ reminder: { enabled: granted, time, tone: profile.reminder?.tone ?? 'cheeky' } });
    markReminderAsked();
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
    <View style={[styles.challenge, { marginTop: claim ? 14 : 32 }, claim && { backgroundColor: t.night.tint, shadowOpacity: 0, elevation: 0 }]} testID={claim ? 'challenge-claim' : 'challenge-row'}>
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
    <PressableScale onPress={() => router.push('/challenge')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Weekly challenge done. Claim your reward">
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
      <View style={[styles.riskCard, { backgroundColor: t.night.tint }]} testID="streak-at-risk">
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.title2, { color: t.colors.label }]}>{`Keep your ${streak}-day streak`}</Text>
          <Text style={[t.type.body, { color: t.colors.label, marginTop: 4 }]}>Cook something quick before midnight. Leftovers count too.</Text>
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
                <Text style={[t.type.subhead, { color: have >= needed ? t.night.green : t.colors.secondaryLabel, fontFamily: t.fonts.interSemi }]} numberOfLines={1}>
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
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingLeft: 10 },
  avatar: { width: 40, height: 40, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...typography.headline },
  importBar: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 16, borderRadius: radii.input, borderCurve: 'continuous' },
  copied: { alignSelf: 'flex-start', marginTop: 10 },
  // The photo fills the card's top; the corners are the card's own.
  tonight: { ...cardLook, marginTop: 18, height: 260, borderRadius: radii.card, borderCurve: 'continuous', overflow: 'hidden' },
  tonightShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 200 },
  // Over the photo: the title, then the facts with the button beside them.
  tonightText: { position: 'absolute', left: 16, right: 16, bottom: 76 },
  tonightRow: { position: 'absolute', left: 16, right: 16, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  another: { position: 'absolute', top: 10, right: 10 },
  doneCard: { ...cardLook, marginTop: 18, paddingHorizontal: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 10 },
  tomorrowRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  challenge: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  askCard: { ...cardLook, marginTop: 14, borderRadius: radii.card, borderCurve: 'continuous', padding: 16, gap: 14 },
  askButtons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  riskCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.card, borderCurve: 'continuous', padding: 16 },
  rescueRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  thumb: { width: 52, height: 52 },
  centerBody: { textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },
});

export default withProfiler('Home', HomeScreen);
