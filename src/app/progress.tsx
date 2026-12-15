/**
 * Profile: you (Settings is the gear, top right), Pro for free users, the streak, your kitchen's
 * numbers, the badges you've earned plus the next three, and what you've cooked. The whole badge
 * list, the stickers you've found and your level are on their own screen (/badges).
 * Every number comes from useStats(), so it matches Home, Plan and the Streak screen.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { EmptyFox } from '../components/mascot/EmptyFox';
import { Card, CountUp, MonoLabel, RoundButton } from '../components/night';
import { useFocusedValue } from '../lib/useFocusedValue';
import { PhotoFrame } from '../components/PhotoFrame';
import { PopCard, PopIconButton } from '../components/pop';
import { PressableScale } from '../components/ui/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { AnimatedNumber, Button, IconButton, ProgressBar, Section, SectionHeader, Separator } from '../components/ui';
import { goalsOn } from '../data/mock';
import { showPaywall, useProGate } from '../lib/pro';
import { BADGES, type Badge } from '../lib/progress';
import { badgeColor } from '../components/badgeColor';
import { nb, noWidow } from '../lib/text';
import { useTonightPick } from '../lib/tonightPick';
import { useStats } from '../state/stats';
import { totalsFor, useStore } from '../state/store';
import { card as cardLook, fonts, night, roles, useTheme, typography, radii } from '../theme';
import { TopFade } from '../components/TopFade';

const dayKey = (d: Date) => d.toDateString();
export default function ProfileScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { cooked, getRecipe, goals, customRecipes, plan, favorites, fun, profile } = useStore();
  const { streak, freezesLeft, todaySafe } = useStats();
  const shownStreak = useFocusedValue(streak);
  const { tonight } = useTonightPick();
  const { isPro, offerPro } = useProGate();
  const [allHistory, setAllHistory] = useState(false);

  const now = new Date();
  const input = { cooked, customRecipes, plan, favorites, fun, streak };
  const today = cooked.filter((c) => dayKey(new Date(c.date)) === dayKey(now));
  const eaten = totalsFor(
    today.map((c) => c.recipeId),
    getRecipe,
  );
  // Newest first.
  const history = useMemo(() => [...cooked].sort((a, b) => b.date.localeCompare(a.date)), [cooked]);

  const streakLine = todaySafe
    ? `Today counts. Tomorrow makes it ${streak + 1}.`
    : streak > 0
      ? `Cook dinner today to make it ${streak + 1}. Leftovers count too.`
      : 'Cook dinner today to start a streak. Leftovers count too.';

  // "Your kitchen" numbers and the photo gallery.
  const minutesCooked = history.reduce((n, c) => n + (getRecipe(c.recipeId)?.minutes ?? 0), 0);
  const favorite = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of history) counts.set(c.recipeId, (counts.get(c.recipeId) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? getRecipe(top[0]) : undefined;
  }, [history, getRecipe]);

  // One row per dish, newest first: when you last made it and how it tasted.
  const dishes = useMemo(() => {
    const seen = new Set<string>();
    return history.filter((c) => (seen.has(c.recipeId) ? false : (seen.add(c.recipeId), true)));
  }, [history]);
  const shownDishes = allHistory ? dishes : dishes.slice(0, 5);

  // Every badge you've earned, then the three you're closest to ("23 / 50").
  const progressOf = (b: Badge) => {
    const [done, needed] = b.count(input);
    return Math.min(done, needed) / needed;
  };
  const earned = fun.badges.map((id) => BADGES.find((b) => b.id === id)).filter((b): b is Badge => !!b);
  const nextUp = BADGES.filter((b) => !fun.badges.includes(b.id)).sort((a, b) => progressOf(b) - progressOf(a)).slice(0, 3);
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: t.layout.screen, paddingBottom: insets.bottom + 40, width: '100%', maxWidth: 700, alignSelf: 'center' }}>
        <View style={styles.bar}>
          <RoundButton icon="back" label="Back" onPress={back} size={40} />
          <RoundButton icon="gear" label="Settings" onPress={() => router.push('/settings')} size={40} />
        </View>
        <View style={styles.top}>
          <View style={[styles.avatar, { backgroundColor: night.lilac }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={[t.type.title1, { color: night.onBright }]}>{(firstName[0] ?? '?').toUpperCase()}</Text>
          </View>
          <Text style={[t.type.largeTitle, { color: t.colors.label, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
            {firstName || 'You'}
          </Text>
        </View>

        {/* Free users only, and only after the first "Dinner's served" (offerPro). */}
        {!isPro && offerPro && (
          <PressableScale onPress={() => showPaywall('settings')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Pantry Pop Pro. Unlimited imports and cookbooks" style={styles.proCard} testID="pro-card">
            <View style={[styles.crown, { borderColor: t.colors.border }]}>
              <Icon name="crown" size={20} color={roles.brand} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.headline, { color: t.colors.label }]}>Pantry Pop Pro</Text>
              <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]} numberOfLines={2}>
                Unlimited imports and cookbooks
              </Text>
            </View>
            <Icon name="chevronRight" size={14} color={t.colors.secondaryLabel} />
          </PressableScale>
        )}

        <Card style={styles.streakCard}>
          <View style={styles.streakHead} accessible accessibilityLabel={`${streak > 0 ? `${streak}-day streak` : 'No streak yet'}${streak > 0 && freezesLeft > 0 ? `, ${freezesLeft} freeze ready` : ''}. ${streakLine}`} testID="streak-card">
            <Icon name="flameFill" size={24} color={streak > 0 ? night.saffron : night.tertiary} />
            <View style={styles.streakCount} testID="streak-count">
              <CountUp to={shownStreak} format={(n) => (n > 0 ? `${n}-day streak` : 'No streak yet')} style={[t.type.title3, { color: t.colors.label }]} />
            </View>
            {streak > 0 && freezesLeft > 0 && (
              <View style={[styles.pill, { backgroundColor: night.card, borderColor: roles.border }]} testID="streak-freeze">
                <Icon name="snowflake" size={14} color={night.sky} />
                <Text style={[t.type.subhead, { color: night.sky, fontFamily: fonts.interSemi }]}>{`${freezesLeft} freeze ready`}</Text>
              </View>
            )}
          </View>
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 6 }, t.noWidows.style]} {...t.noWidows.props}>
            {noWidow(streakLine)}
          </Text>

        </Card>

        {/* Your kitchen: what you've built up so far (only real numbers, nothing invented). */}
        {history.length > 0 && (
          <>
            <SectionHeader title="Your kitchen" />
            {/* Three equal columns: a big number (or the favorite's photo) above a one-line label. */}
            <PopCard color={night.card} contentStyle={styles.kitchen} testID="your-kitchen">
              <KitchenStat value={history.length} label={history.length === 1 ? 'meal cooked' : 'meals cooked'} />
              <KitchenStat value={minutesCooked} label="minutes" />
              {favorite && (
                <PressableScale onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: favorite.id } })} accessibilityLabel={`Your favorite: ${favorite.title}`} style={styles.kitchenCol}>
                  <View style={styles.kitchenTop}>
                    <PhotoFrame recipe={favorite} radius={12} iconSize={16} square style={{ width: 40, height: 40 }} />
                  </View>
                  <Text style={[t.type.caption1, styles.kitchenLabel, { color: t.pop.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    Favorite
                  </Text>
                </PressableScale>
              )}
            </PopCard>
          </>
        )}

        {/* Tap one for what it takes. */}
        <SectionHeader title="Badges" />
        <View style={styles.badges} testID="badge-row">
          {[...earned, ...nextUp].map((b) => {
            const got = fun.badges.includes(b.id);
            const [done, needed] = b.count(input);
            return (
              <PressableScale
                key={b.id}
                onPress={() => toast({ message: b.hint, icon: got ? b.icon : 'lock', tone: 'info' })}
                accessibilityRole="button"
                accessibilityLabel={got ? `${b.title}, earned` : `${b.title}, not earned yet. ${Math.min(done, needed)} of ${needed}. ${b.hint}.`}
                style={styles.badgeCell}
              >
                {/* Locked: the real badge, greyed out, with a small lock (so you want to earn it). */}
                <View>
                  <View style={[styles.badgeCoin, { backgroundColor: got ? badgeColor(b.id) : night.raised }, !got && { opacity: 0.55 }, got && b.icon === 'crown' && styles.crownCoin]}>
                    <Icon name={b.icon} size={26} color={!got ? night.secondary : b.icon === 'crown' ? roles.brand : night.onBright} weight="bold" />
                  </View>
                  {!got && (
                    <View style={[styles.badgeLock, { backgroundColor: night.card, borderColor: night.bg }]}>
                      <Icon name="lock" size={11} color={night.text} weight="bold" />
                    </View>
                  )}
                </View>
                <View>
                  <Text style={[styles.badgeName, { color: got ? t.colors.label : t.colors.secondaryLabel }]} numberOfLines={2}>
                    {b.title}
                  </Text>
                  {/* Right under its name, however many lines that takes. */}
                  {!got && <MonoLabel style={styles.badgeCount}>{`${Math.min(done, needed)} / ${needed}`}</MonoLabel>}
                </View>
              </PressableScale>
            );
          })}
        </View>
        <Button kind="secondary" size="small" label="See all badges" onPress={() => router.push('/badges')} style={{ marginTop: 16 }} testID="all-badges" />

        {/* Cooking history: one outlined row per dish */}
        <SectionHeader title="Cooking history" subtitle={dishes.length ? 'Your dishes, newest first' : undefined} />
        {dishes.length === 0 ? (
          // One compact row with the next step: cook tonight's pick.
          <PressableScale
            onPress={() => tonight && router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })}
            disabled={!tonight}
            scaleTo={0.98}
            accessibilityLabel={tonight ? `Your first dish shows up here. Cook tonight’s pick: ${tonight.recipe.title}` : 'Your first dish shows up here'}
            style={styles.emptyHistory}
            testID="history-empty"
          >
            <EmptyFox size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[t.type.headline, { color: t.colors.label }]} numberOfLines={2}>
                Your first dish shows up here
              </Text>
              {tonight && (
                <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]} numberOfLines={1} testID="history-cook-pick">
                  Cook tonight’s pick: {tonight.recipe.title}
                </Text>
              )}
            </View>
            {tonight && <Icon name="chevronRight" size={14} color={t.colors.secondaryLabel} weight="bold" />}
          </PressableScale>
        ) : (
          <View style={{ gap: 12 }}>
            {shownDishes.map((c) => {
              const r = getRecipe(c.recipeId);
              if (!r) return null;
              const when = new Date(c.date);
              // Short: "Thu · loved it", "Today", "Nov 12 · yum".
              const old = now.getTime() - when.getTime() > 6 * 86400000;
              const day = dayKey(when) === dayKey(now) ? 'Today' : old ? when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : when.toLocaleDateString('en-US', { weekday: 'short' });
              const said = c.rating === 'amazing' ? ' · loved it' : c.rating === 'yum' ? ' · good' : c.rating === 'meh' ? ' · meh' : '';
              return (
                <PopCard key={c.recipeId} radius={20} depth={4} contentStyle={styles.historyRow}>
                  <PressableScale onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} scaleTo={0.98} accessibilityLabel={`${r.title}, last cooked ${old ? when.toDateString() : day}${said}. Opens the recipe`} style={styles.historyMain}>
                    {c.photo ? <PhotoFrame uri={c.photo} radius={14} style={styles.historyThumb} /> : <PhotoFrame recipe={r} iconSize={20} radius={14} square style={styles.historyThumb} />}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[t.type.title3, { color: t.colors.label, ...typography.headline }]} numberOfLines={3}>
                        {r.title}
                      </Text>
                      <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]}>
                        {day}
                        {said}
                      </Text>
                    </View>
                  </PressableScale>
                  <PopIconButton icon="restart" style={styles.replay} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: r.id } })} accessibilityLabel="Cook again" accessibilityHint={`Cooks ${r.title} again`} />
                </PopCard>
              );
            })}
            {dishes.length > 5 && <Button label={allHistory ? 'Show less' : `Show all ${dishes.length}`} variant="plain" size="medium" onPress={() => setAllHistory((v) => !v)} />}
          </View>
        )}

        {/* Pro, and only when switched on in Settings. */}
        {isPro && goalsOn(goals) && (
          <>
            <SectionHeader title="Daily goals" />
            <Section>
              <GoalRow label="Protein" unit="g" eaten={eaten.protein} goal={goals.protein} color={t.colors.protein} goalName="protein goal" onEdit={() => router.push('/goals')} />
              <Separator />
              <GoalRow label="Calories" unit="kcal" eaten={eaten.calories} goal={goals.calories} color={t.colors.carbs} goalName="calorie goal" onEdit={() => router.push('/goals')} />
            </Section>
          </>
        )}
      </ScrollView>
      {/* Nothing scrolls up under the clock. */}
      <TopFade />
    </View>
  );
}

function KitchenStat({ value, label }: { value: number; label: string }) {
  const t = useTheme();
  return (
    <View style={styles.kitchenCol}>
      <View style={styles.kitchenTop}>
        <AnimatedNumber value={value} style={[styles.kitchenNum, { color: t.pop.ink }]} />
      </View>
      <Text style={[t.type.caption1, styles.kitchenLabel, { color: t.pop.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </View>
  );
}

/** One daily goal: "Protein   33 of 170 g ✎", then its progress bar. The pencil opens the goals sheet. */
function GoalRow({ label, goalName, unit, eaten, goal, color, onEdit }: { label: string; goalName: string; unit: string; eaten: number; goal: number; color: string; onEdit: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.goal}>
      <View style={styles.goalLine}>
        <Text style={[t.type.headline, { color: t.colors.label, flex: 1, minWidth: 0 }]}>{label}</Text>
        <AnimatedNumber value={eaten} suffix={` of ${nb(goal, unit)}`} style={[t.type.footnote, { color: t.colors.secondaryLabel }]} />
        <IconButton icon="edit" accessibilityLabel={`Edit your ${goalName}`} color={t.colors.secondaryLabel} iconSize={14} size={36} onPress={onEdit} />
      </View>
      <ProgressBar value={eaten / goal} color={color} height={8} label={`${label} today`} />
    </View>
  );
}


const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  avatar: { width: 64, height: 64, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  proCard: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  streakCard: { marginTop: 14, padding: 18 },
  // The streak always shows in full: when there's no room beside it, the freeze pill drops to the next line.
  streakHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  streakCount: { flexGrow: 1, flexShrink: 0 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.chip, borderWidth: 1 },
  // Four in a row.
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  badgeCell: { width: '25%', paddingHorizontal: 4, alignItems: 'center', gap: 8, minHeight: 44 },
  badgeName: { ...typography.footnote, textAlign: 'center' },
  badgeCount: { fontSize: 12, lineHeight: 16, textAlign: 'center', fontVariant: ['tabular-nums'] },
  badgeLock: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: radii.chip, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badgeCoin: { width: 64, height: 64, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  // "33 of 285 g" and the Edit button on one line (the button keeps its 44pt tap height without adding space).
  goalLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: -6 },
  kitchen: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 16, paddingHorizontal: 12 },
  // Three equal columns, each centered: a 40pt-high top (big number or the favorite's photo) and a one-line label.
  kitchenCol: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  kitchenTop: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  kitchenLabel: { textAlign: 'center', alignSelf: 'stretch' },
  kitchenNum: { ...typography.title1 },
  emptyHistory: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.card, borderCurve: 'continuous' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12 },
  historyMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: 76 },
  historyThumb: { width: 56, height: 56 },
  // A white circle on a white card: the thin border keeps the circle visible.
  replay: { borderWidth: 1, borderColor: roles.border, borderRadius: radii.chip },
  // A crown is never a heavy dark circle: white, with an orange crown.
  crownCoin: { backgroundColor: roles.surface, borderWidth: 1, borderColor: roles.border },
  crown: { width: 44, height: 44, borderRadius: radii.chip, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  goal: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
});
