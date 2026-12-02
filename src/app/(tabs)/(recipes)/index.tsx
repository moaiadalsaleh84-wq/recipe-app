/**
 * Home (the "Tonight" tab). Three states, decided by the shared stats:
 *   normal         "What's for dinner, Moaiad?": tonight's pick, the fox, the weekly challenge
 *   streak at risk 7 pm or later, a streak to keep and nothing counted today: rescue dinners
 *   leftovers      from "I'm eating leftovers": log them, use a freeze, or cook after all
 *   done           dinner cooked (or leftovers logged) today: "Tonight's done! Streak safe." and
 *                  tomorrow's dinner, one tap from its recipe
 * See docs/redesign-spec.md (screens 02, 09, 10).
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../components/Icon';
import { FOX_SIZE, Mascot, MascotPerch } from '../../../components/mascot/Fox';
import { MOOD_MOTION, MOOD_POSE, foxMood } from '../../../components/mascot/controller';
import { useFoxContext } from '../../../lib/foxContext';
import { Bar, Divider, MonoLabel, PinkCard, RoundButton, SpeechBubble, StatPills, Tag, TextButton } from '../../../components/night';
import { PhotoFrame } from '../../../components/PhotoFrame';
import { PopButton } from '../../../components/pop';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/Toast';
import type { Recipe } from '../../../data/mock';
import { withProfiler } from '../../../lib/devProfiler';
import { haptics } from '../../../lib/haptics';
import { pantryMatch } from '../../../lib/moods';
import { showPaywall, useProGate } from '../../../lib/pro';
import { XP, isoWeek } from '../../../lib/progress';
import { recapFor, recapWeek } from '../../../lib/recap';
import { AT_RISK_HOUR, clockTime, foxLineFor, lastNightsDinner, recipeChips, rescueDinners, rescueNote } from '../../../lib/tonight';
import { useTomorrowDinner, useTonightPick } from '../../../lib/tonightPick';
import { useNow, useStats } from '../../../state/stats';
import { useStore, useStoreSelector } from '../../../state/store';
import { night, useTheme } from '../../../theme';
import { PressableScale } from '../../../components/PressableScale';

const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });
const startCooking = (id: string) => router.push({ pathname: '/cook/[id]', params: { id } });

function HomeScreen() {
  const now = useNow();
  const stats = useStats(now);
  const [leftovers, setLeftovers] = useState(false);
  const atRisk = stats.streak > 0 && !stats.todaySafe && now.getHours() >= AT_RISK_HOUR;
  useWeeklyRecap();
  // Leftovers only make sense while today still needs saving.
  if (leftovers && !stats.todaySafe) return <LeftoversView now={now} onBack={() => setLeftovers(false)} />;
  if (atRisk) return <AtRiskView now={now} onLeftovers={() => setLeftovers(true)} />;
  if (stats.cookedToday || stats.leftoversToday) return <DoneView />;
  return <TonightView />;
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
    // A moment after Home appears, so it doesn't fight the tab's own fade-in. (Marked as asked only
    // when it opens: if the data changes before that, the timer restarts instead of being lost.)
    const id = setTimeout(() => {
      asked.current = true;
      router.push('/recap');
    }, 600);
    return () => clearTimeout(id);
  }, [cooked, fun.recapsSeen]);
}

/* ------------------------------------------------------------------ */
/* Normal: tonight's pick                                               */
/* ------------------------------------------------------------------ */

function TonightView() {
  const { profile, pantry } = useStore();
  const stats = useStats();
  // His mood follows the time of day and the streak (FoxController).
  const mood = foxMood(useFoxContext());
  const [shift, setShift] = useState(0);
  const { tonight } = useTonightPick(shift);
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  const recipe = tonight?.recipe;
  const match = recipe ? pantryMatch(recipe, pantry) : { have: 0, needed: 0 };
  const morning = new Date().getHours() < 11;

  const another = () => {
    haptics.select();
    setShift((n) => n + 1);
  };
  const header = <HomeHeader title={firstName ? `What’s for dinner, ${firstName}?` : 'What’s for dinner?'} />;

  return (
    <TabScreen title="Home" header={header} scrollToTopTab="(recipes)" onRefresh={async () => another()}>
      {recipe ? (
        <>
          <PickCard recipe={recipe} label={morning ? 'Today’s pick' : 'Tonight’s pick'} have={match.have} needed={match.needed} />
          <View style={styles.actions}>
            <PopButton label="Cook this tonight" badge={`+${XP.cooked} XP`} style={{ flex: 1 }} onPress={() => startCooking(recipe.id)} testID="home-cook" />
            <PopButton kind="secondary" icon="shuffle" accessibilityLabel="Another idea" onPress={another} style={{ width: 54 }} faceStyle={{ paddingHorizontal: 0 }} haptic={null} testID="home-shuffle" />
          </View>
        </>
      ) : null}

      {/* The fox peeks over the challenge card, talking about tonight. */}
      <View style={{ marginTop: 26 }}>
        {recipe ? (
          <SpeechBubble tail="right" tailAt={0.62} style={styles.homeBubble}>
            {foxLineFor(recipe, match.have, match.needed)}
          </SpeechBubble>
        ) : null}
        <View>
          <MascotPerch pose={MOOD_POSE[mood]} size={FOX_SIZE.perch} side="top" inset={20} delay={250} mood={MOOD_MOTION[mood]} reacts testID="home-fox" />
          <ChallengeCard done={stats.challenge.done} goal={stats.challenge.goal} week={stats.week} complete={stats.challenge.complete && !stats.challengeClaimed} />
        </View>
      </View>
    </TabScreen>
  );
}

/** Home's top: your avatar (opens Profile), the streak and XP pills, Import (+), then the title. */
function HomeHeader({ title }: { title: string }) {
  const t = useTheme();
  const { profile } = useStore();
  const { canImport } = useProGate();
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  return (
    <View style={{ marginBottom: 20 }}>
      <View style={styles.topRow}>
        <PressableScale onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel="Your profile" style={[styles.avatar, { backgroundColor: t.night.lilac }]} testID="home-avatar">
          <Text style={[styles.avatarText, { color: t.night.onBright }]}>{(firstName[0] ?? '·').toUpperCase()}</Text>
        </PressableScale>
        <View style={{ flex: 1 }} />
        <StatPills />
        <RoundButton icon="plus" label="Import a recipe" size={37} onPress={() => (canImport ? router.push('/import') : showPaywall('imports'))} />
      </View>
      <Text style={[t.type.largeTitle, { color: t.colors.label, marginTop: 18, fontSize: 38, lineHeight: 41 }, t.noWidows.style]} accessibilityRole="header" {...t.noWidows.props}>
        {title}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Done for today                                                       */
/* ------------------------------------------------------------------ */

function DoneView() {
  const t = useTheme();
  const stats = useStats();
  const doneMood = foxMood(useFoxContext());
  const next = useTomorrowDinner();
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const day = `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()}`;
  return (
    <TabScreen title="Home" header={<HomeHeader title="Tonight’s done!" />} scrollToTopTab="(recipes)">
      <View style={styles.doneTop} testID="home-done">
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.safeRow}>
            <Icon name="flameFill" size={22} color={t.night.saffron} />
            <Text style={[t.type.title2, { color: t.night.saffron }]}>Streak safe.</Text>
          </View>
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 6 }, t.noWidows.style]} {...t.noWidows.props}>
            {stats.leftoversToday && !stats.cookedToday ? `Leftovers count. That’s ${stats.streak} days in a row.` : `That’s ${stats.streak} ${stats.streak === 1 ? 'day' : 'days'} in a row. Put your feet up.`}
          </Text>
        </View>
        <Mascot pose={doneMood === 'late' ? 'doze' : 'tasting'} size={FOX_SIZE.side} shadow style={{ marginRight: -10 }} testID="home-done-fox" />
      </View>

      {next && (
        <View style={{ marginTop: 22 }}>
          <MonoLabel color={t.night.pink}>{`Tomorrow · ${day}${next.fromPlan ? ' · planned' : ''}`}</MonoLabel>
          <PressableScale onPress={() => openRecipe(next.recipe.id)} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${next.recipe.title}. Open the recipe`} style={[styles.tomorrowRow]} testID="home-tomorrow">
            <PhotoFrame recipe={next.recipe} radius={14} square style={styles.tomorrowThumb} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.title3, { color: t.colors.label }]} numberOfLines={2}>
                {next.recipe.title}
              </Text>
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
                {next.recipe.minutes} min{next.have > 0 ? ' · ' : ''}
                {next.have > 0 && <Text style={{ color: t.night.green }}>{`${next.have} of ${next.needed} at home`}</Text>}
              </Text>
            </View>
          </PressableScale>
          <PopButton label="Open tomorrow’s recipe" onPress={() => openRecipe(next.recipe.id)} style={{ marginTop: 14 }} testID="home-open-tomorrow" />
        </View>
      )}

      <View style={{ marginTop: 26 }}>
        <ChallengeCard done={stats.challenge.done} goal={stats.challenge.goal} week={stats.week} complete={stats.challenge.complete && !stats.challengeClaimed} />
      </View>
    </TabScreen>
  );
}

function PickCard({ recipe, label, have, needed }: { recipe: Recipe; label: string; have: number; needed: number }) {
  const t = useTheme();
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const toggleFavorite = useStoreSelector((s) => s.toggleFavorite);
  return (
    <View>
      <PressableScale onPress={() => openRecipe(recipe.id)} accessibilityRole="button" accessibilityLabel={`${recipe.title}. Open the recipe`}>
        <PhotoFrame radius={16} recipe={recipe} style={{ aspectRatio: 2.19 }} />
      </PressableScale>
      <RoundButton
        icon={fav ? 'heartFill' : 'heart'}
        color={fav ? t.night.pink : t.night.text}
        label={fav ? 'Remove from favorites' : 'Save to favorites'}
        onPhoto
        onPress={() => {
          haptics.select();
          toggleFavorite(recipe.id);
        }}
        style={{ position: 'absolute', top: 10, right: 10 }}
      />
      <MonoLabel color={t.night.pink} style={{ marginTop: 16 }}>
        {label}
      </MonoLabel>
      <PressableScale onPress={() => openRecipe(recipe.id)} accessibilityRole="button">
        <Text style={[t.type.display, { color: t.colors.label, marginTop: 4 }]} numberOfLines={2}>
          {recipe.title}
        </Text>
      </PressableScale>
      <View style={styles.meta}>
        <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>
          {recipe.minutes} min · {recipe.difficulty}
          {have > 0 ? ' · ' : ''}
        </Text>
        {have > 0 && (
          <>
            <View style={[styles.dot, { backgroundColor: t.night.green }]} />
            <Text style={[t.type.body, { color: t.night.green, fontFamily: t.fonts.interSemi }]}> At home </Text>
            <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>
              {have} of {needed}
            </Text>
          </>
        )}
      </View>
      <View style={styles.chips}>
        {recipeChips(recipe).map((c) => (
          <Tag key={c.label} label={c.label} accent={c.accent} />
        ))}
      </View>
    </View>
  );
}

/** The pink weekly challenge card. When it's complete and not claimed yet, tap to claim. */
export function ChallengeCard({ done, goal, week, complete }: { done: number; goal: number; week: number; complete: boolean }) {
  const t = useTheme();
  return (
    <PinkCard onPress={complete ? () => router.push('/challenge') : undefined}>
      <MonoLabel color={t.night.onPink}>{`Week ${week} · Challenge`}</MonoLabel>
      <Text style={[t.type.title2, { color: t.night.onPink }]}>{complete ? 'Challenge done! Claim it' : `Cook ${goal} dinners`}</Text>
      <View style={styles.challengeRow}>
        <Bar value={done / goal} color={t.night.onPink} track={t.night.pinkTrack} height={10} delay={300} style={{ flex: 1 }} />
        <Text style={[styles.challengeCount, { color: t.night.onPink }]}>
          {done}/{goal}
        </Text>
      </View>
    </PinkCard>
  );
}

/* ------------------------------------------------------------------ */
/* Streak at risk                                                       */
/* ------------------------------------------------------------------ */

function AtRiskView({ now, onLeftovers }: { now: Date; onLeftovers: () => void }) {
  const t = useTheme();
  const { allRecipes, pantry, profile } = useStore();
  const { streak } = useStats(now);
  const rescue = rescueDinners(allRecipes, pantry, profile.diets);
  return (
    <TabScreen title="Tonight" scrollToTopTab="(recipes)">
      <View style={[styles.riskCard, { backgroundColor: t.night.saffronTint, borderColor: t.night.saffronLine }]} testID="streak-at-risk">
        {/* The time runs the full width, above the fox; the words beside him leave him room. */}
        <MonoLabel color={t.night.saffron} numberOfLines={1}>{`${clockTime(now)} · Ends at midnight`}</MonoLabel>
        <View style={{ paddingRight: 96 }}>
          <Text style={[t.type.title2, { color: t.colors.label, marginTop: 8 }]}>{`Your ${streak}-day streak is getting nervous.`}</Text>
          <Text style={[t.type.body, { color: t.colors.secondaryLabel, marginTop: 6 }]}>Even eggs on toast counts. I won’t tell.</Text>
        </View>
        {/* He's mid-step out of the card: his foot crosses its bottom edge. */}
        <Mascot pose={MOOD_POSE.atRisk} size={116} mood="lively" style={styles.riskFox} testID="home-risk-fox" />
      </View>

      <MonoLabel color={t.colors.label} style={{ marginTop: 28, marginBottom: 12 }}>{`Rescue dinners · Under ${rescue.limit} min`}</MonoLabel>
      {rescue.list.map(({ recipe, have, needed }) => (
        <View key={recipe.id}>
          <Divider />
          <PressableScale onPress={() => openRecipe(recipe.id)} accessibilityRole="button" style={[styles.rescueRow]}>
            <PhotoFrame radius={12} recipe={recipe} square style={styles.thumb} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.title3, styles.oneLine, { color: t.colors.label }]} numberOfLines={1}>
                {recipe.title}
              </Text>
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
                {rescueNote(recipe)}
              </Text>
            </View>
            {have > 0 && (
              <Text style={[t.type.subhead, { color: t.night.green, fontFamily: t.fonts.interSemi }]}>
                {have} of {needed} at home
              </Text>
            )}
          </PressableScale>
        </View>
      ))}
      <PopButton kind="secondary" label="I’m eating leftovers" onPress={onLeftovers} style={{ marginTop: 24 }} testID="eating-leftovers" />
    </TabScreen>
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
        <Mascot pose="tasting" size={FOX_SIZE.hero} shadow />
        <Text style={[t.type.display, { color: t.colors.label, marginTop: 28, textAlign: 'center' }]}>Leftovers count!</Text>
        <Text style={[t.type.body, styles.centerBody, { color: t.colors.secondaryLabel }, t.noWidows.style]} {...t.noWidows.props}>
          {last ? `${last.label} keeps your ${next}-day streak alive. Honestly, it’s better the next day.` : `Leftovers keep your ${next}-day streak alive. Honestly, they’re better the next day.`}
        </Text>
      </View>
      <PopButton
        label="Log leftovers"
        style={{ marginTop: 28 }}
        testID="log-leftovers"
        onPress={() => {
          logLeftovers(last?.recipe.id);
          toast({ message: `Logged. That’s a ${next}-day streak!`, icon: 'flameFill' });
        }}
      />
      <PopButton
        kind="secondary"
        icon="snowflake"
        iconColor={t.night.sky}
        label={freezesLeft > 0 ? `Night out? Use a freeze (${freezesLeft} left)` : 'No freeze left this week'}
        disabled={freezesLeft === 0}
        style={{ marginTop: 12 }}
        testID="use-freeze"
        onPress={() => {
          spendFreeze();
          toast({ message: `Freeze used. Your ${streak}-day streak is safe.`, icon: 'snowflake', tone: 'info' });
        }}
      />
      <TextButton label="Actually, let’s cook" onPress={onBack} style={{ marginTop: 14 }} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 37, height: 37, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'BricolageDisplay-Bold', fontSize: 18, lineHeight: 22 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  homeBubble: { marginRight: 114, marginBottom: 14 },
  challengeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  challengeCount: { fontFamily: 'BricolageDisplay-Bold', fontSize: 17, lineHeight: 21 },
  riskCard: { borderRadius: 16, borderWidth: 2, borderCurve: 'continuous', padding: 18, paddingBottom: 20, minHeight: 148 },
  riskFox: { position: 'absolute', right: 0, bottom: -5 },
  rescueRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  thumb: { width: 52, height: 52 },
  // Titles are balanced over 2 lines on the web by default; a row title stays on one line.
  oneLine: { textWrap: 'nowrap' } as object,
  doneTop: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -6 },
  safeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tomorrowRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10, padding: 12, borderRadius: 16, borderCurve: 'continuous', backgroundColor: night.card },
  tomorrowThumb: { width: 64, height: 64 },
  centerBody: { textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },
});

export default withProfiler('Home', HomeScreen);
