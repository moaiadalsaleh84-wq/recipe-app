/**
 * Home, always in the same order: your avatar and streak, a greeting and "Tonight", the Tonight card, Your
 * recipes, This week, and (with only a few recipes) where to import one.
 *   the Tonight card   the pick, with "Cook tonight" and another idea; after 7 pm with a streak to keep the ideas
 *                      are quick dinners and a row under it also takes leftovers; once dinner is cooked (or
 *                      leftovers logged) the same card says so, with tomorrow's dinner
 *   leftovers          from that row: log them, use a freeze, or cook after all
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../../components/Icon';
import { TextButton } from '../../../components/night';
import { ThisWeek } from '../../../components/home/ThisWeek';
import { TonightDone, TonightIdeas } from '../../../components/home/TonightCard';
import { YourRecipes } from '../../../components/home/YourRecipes';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import { timeLabel } from '../../../data/onboarding';
import { askReminderPermission } from '../../../lib/dinnerReminders';
import { useFocusedValue } from '../../../lib/useFocusedValue';
import { useCopiedLink } from '../../../lib/copiedLink';
import { withProfiler } from '../../../lib/devProfiler';
import { haptics } from '../../../lib/haptics';
import { showPaywall, useProGate } from '../../../lib/pro';
import { isoWeek } from '../../../lib/progress';
import { recapFor, recapWeek } from '../../../lib/recap';
import { AT_RISK_HOUR, lastNightsDinner, rescueDinners } from '../../../lib/tonight';
import { useTomorrowDinner, useTonightPick } from '../../../lib/tonightPick';
import { useNow, useStats } from '../../../state/stats';
import { useStore } from '../../../state/store';
import { box, radii, roles, typography, useTheme } from '../../../theme';
import { Chip } from '../../../components/ui/Chip';
import { PressableScale } from '../../../components/ui/PressableScale';
import { Button } from '../../../components/ui/Button';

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

/** An import prompt only helps while you have fewer recipes than this. */
const FEW_RECIPES = 3;

function HomeView({ now, atRisk, onLeftovers }: { now: Date; atRisk: boolean; onLeftovers: () => void }) {
  const { profile, cooked, leftovers, customRecipes, getRecipe, allRecipes, pantry } = useStore();
  const stats = useStats(now);
  const [shift, setShift] = useState(0);
  const { tonight, ideas } = useTonightPick();
  const next = useTomorrowDinner();
  const done = stats.cookedToday || stats.leftoversToday;
  const another = () => {
    haptics.select();
    setShift((n) => n + 1);
  };
  // What you had tonight: what you cooked, or the dinner the leftovers were from.
  const today = now.toDateString();
  const eaten = getRecipe(cooked.find((c) => new Date(c.date).toDateString() === today)?.recipeId) ?? getRecipe(leftovers.find((l) => new Date(l.date).toDateString() === today)?.recipeId) ?? tonight?.recipe;
  // Late and the streak isn't safe yet: the card offers quick dinners.
  const quick = atRisk ? rescueDinners(allRecipes, pantry, profile.diets).list.map((x) => x.recipe) : [];
  const dinners = quick.length ? quick : ideas.map((p) => p.recipe);

  return (
    <TabScreen
      title="Tonight"
      headerTop={<HomeTop />}
      header={<HomeTitle now={now} />}
      scrollToTopTab="(recipes)"
      onRefresh={done || dinners.length < 2 ? undefined : async () => another()}
    >
      {done && eaten ? <TonightDone recipe={eaten} leftovers={!stats.cookedToday} streak={stats.streak} next={next?.recipe} /> : dinners.length ? <TonightIdeas ideas={dinners} index={shift} onAnother={another} /> : null}
      {atRisk ? <StreakRow streak={stats.streak} onPress={onLeftovers} /> : null}
      <CopiedLink />
      {done ? <ReminderAsk /> : null}
      <YourRecipes />
      <ThisWeek now={now} />
      {customRecipes.length < FEW_RECIPES ? <ImportRow /> : null}
    </TabScreen>
  );
}

/** Home's top: your avatar (opens Profile) on the left, the streak on the right (only once it's 1 or more). */
function HomeTop() {
  const t = useTheme();
  const { profile } = useStore();
  const { streak } = useStats();
  const shownStreak = useFocusedValue(streak);
  const initial = profile.name.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase();
  return (
    <View style={styles.topRow}>
      <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={6} style={styles.avatar} testID="home-avatar">
        {/* Your own initial (from your name in Profile). No name yet: a person. */}
        {initial ? <Text style={[typography.headline, { color: t.c.onBrand }]}>{initial}</Text> : <Icon name="person" size={18} color={t.c.onBrand} />}
      </PressableScale>
      {streak >= 1 && (
        <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel={`${streak} day streak. Open your profile`} style={styles.streak} hitSlop={6} testID="home-streak">
          <Icon name="flameFill" size={15} color={t.c.streak} />
          <Text style={[t.type.amount, t.fonts.semibold, { color: t.c.ink }]} numberOfLines={1}>
            {shownStreak}
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

const greeting = (hour: number) => (hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening');

function HomeTitle({ now }: { now: Date }) {
  const t = useTheme();
  const { profile } = useStore();
  const name = profile.name.trim().split(/\s+/)[0];
  return (
    <View style={styles.title}>
      <Text style={[t.type.caption, { color: t.c.ink2 }]} numberOfLines={1} testID="home-greeting">
        {[greeting(now.getHours()), name].filter(Boolean).join(', ')}
      </Text>
      <Text style={[t.type.display, { color: t.c.ink }]} accessibilityRole="header">
        Tonight
      </Text>
    </View>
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

/** A small white row: an icon, a line or two, and a chevron. */
function Row({ icon, iconColor, title, detail, onPress, label, style, testID }: { icon: IconName; iconColor?: string; title: string; detail: string; onPress: () => void; label: string; style?: StyleProp<ViewStyle>; testID: string }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.row, style]} testID={testID}>
      <Icon name={icon} size={20} color={iconColor ?? t.c.ink} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[t.type.headline, { color: t.c.ink }]}>{title}</Text>
        <Text style={[t.type.footnote, { color: t.c.ink2 }]}>{detail}</Text>
      </View>
      <Icon name="chevronRight" size={13} color={t.c.ink3} />
    </PressableScale>
  );
}

/** Where recipes come in (the ＋ in the tab bar does the same): only while you have just a few. */
function ImportRow() {
  const { canImport } = useProGate();
  return (
    <Row
      icon="paste"
      title="Found a recipe online?"
      detail="Paste a link from TikTok or any site"
      label="Import a recipe. Paste a TikTok, Instagram or website link"
      onPress={() => (canImport ? router.push('/import') : showPaywall('imports'))}
      style={{ marginTop: 40 }}
      testID="home-import"
    />
  );
}

/** After 7 pm with a streak that isn't safe yet: cook the quick dinner above, or say you're having leftovers. */
function StreakRow({ streak, onPress }: { streak: number; onPress: () => void }) {
  return (
    <View testID="streak-at-risk">
      <Row
        icon="flameFill"
        iconColor={roles.streak}
        title={`Keep your ${streak}-day streak`}
        detail="Leftovers count too"
        label={`Keep your ${streak}-day streak. Cook before midnight, or log leftovers`}
        onPress={onPress}
        style={{ marginTop: 16 }}
        testID="eating-leftovers"
      />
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
    <View style={[styles.row, styles.ask]} testID="reminder-ask">
      <Text style={[t.type.callout, { color: t.c.ink, flex: 1 }, t.noWidows.style]} {...t.noWidows.props}>
        {`Remind you about dinner at ${timeLabel(time)}?`}
      </Text>
      <Button kind="plain" size="small" label="No" accessibilityLabel="No, don’t remind me" onPress={markReminderAsked} testID="reminder-ask-no" />
      <Button kind="secondary" size="small" label="Yes" accessibilityLabel="Yes, remind me" onPress={() => void yes()} testID="reminder-ask-yes" />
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
        <Text style={[t.type.title1, { color: t.c.ink, textAlign: 'center' }]}>Leftovers count.</Text>
        <Text style={[t.type.body, styles.centerBody, { color: t.c.ink }, t.noWidows.style]} {...t.noWidows.props}>
          {last ? `${last.label} keeps your ${next}-day streak going.` : `Leftovers keep your ${next}-day streak going.`}
        </Text>
      </View>
      <Button
        label="Log leftovers"
        style={{ marginTop: 32 }}
        testID="log-leftovers"
        onPress={() => {
          logLeftovers(last?.recipe.id);
          toast({ message: `Logged. That’s a ${next}-day streak!`, icon: 'flameFill' });
        }}
      />
      <Button
        kind="secondary"
        icon="snowflake"
        label={freezesLeft > 0 ? `Night out? Use a freeze (${freezesLeft} left)` : 'No freeze left this week'}
        disabled={freezesLeft === 0}
        style={{ marginTop: 12 }}
        testID="use-freeze"
        onPress={() => {
          spendFreeze();
          toast({ message: `Freeze used. ${streak}-day streak safe.`, icon: 'snowflake', tone: 'info' });
        }}
      />
      <TextButton label="Actually, let’s cook" onPress={onBack} style={{ marginTop: 16 }} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  avatar: { width: 36, height: 36, borderRadius: radii.full, backgroundColor: roles.ink, alignItems: 'center', justifyContent: 'center' },
  streak: { ...box, flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: radii.full },
  title: { marginTop: 20, marginBottom: 12, gap: 4 },
  copied: { alignSelf: 'flex-start', marginTop: 16 },
  row: { ...box, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.input },
  ask: { marginTop: 16, gap: 8 },
  centerBody: { textAlign: 'center', marginTop: 12, paddingHorizontal: 12 },
});

export default withProfiler('Home', HomeScreen);
