/**
 * Profile (redesign 20): your chef level and XP, the streak (and a freeze if you have one), this
 * month's cooking calendar, badges, and rows for Pro, the dinner reminder, diet and Settings.
 * Further down: stickers, your kitchen, your dishes, cooking history and daily goals.
 * Every number comes from useStats(), so it matches Home, Plan and the Streak screen.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { FOX_SIZE, Mascot } from '../components/mascot/Fox';
import { Bar, Card, Divider, MonoLabel, RoundButton } from '../components/night';
import { PhotoFrame } from '../components/PhotoFrame';
import { PopButton, PopCard, PopIconButton } from '../components/pop';
import { PressableScale } from '../components/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/Toast';
import { AnimatedNumber, Button, IconButton, ProgressBar, Section, SectionHeader, Separator, Stepper } from '../components/ui';
import { goalsOn } from '../data/mock';
import { timeLabel } from '../data/onboarding';
import { allStickers as stickers, levelSticker } from '../data/stickers';
import { enter } from '../motion';
import { showPaywall, useProGate } from '../lib/pro';
import { BADGES } from '../lib/progress';
import { nb, noWidow } from '../lib/text';
import { useTonightPick } from '../lib/tonightPick';
import { useReminderPermission } from '../lib/useReminderPermission';
import { useStats } from '../state/stats';
import { totalsFor, useStore } from '../state/store';
import { fonts, night, useTheme } from '../theme';
import { TopFade } from '../components/TopFade';

const dayKey = (d: Date) => d.toDateString();
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function ProfileScreen() {
  const reduceMotion = useReducedMotion();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { cooked, getRecipe, goals, setGoals, customRecipes, plan, favorites, fun, profile } = useStore();
  const { streak, xp, level: lvl, freezesLeft, todaySafe } = useStats();
  const { tonight } = useTonightPick();
  const { isPro, offerPro, trialDaysLeft } = useProGate();
  const perm = useReminderPermission();
  const [showAll, setShowAll] = useState(false);
  const [allStickers, setAllStickers] = useState(false);
  const [allHistory, setAllHistory] = useState(false);
  const [goalsSheet, setGoalsSheet] = useState(false);
  const [calW, setCalW] = useState(0);

  const now = new Date();
  const input = { cooked, customRecipes, plan, favorites, fun, streak };
  const today = cooked.filter((c) => dayKey(new Date(c.date)) === dayKey(now));
  const eaten = totalsFor(
    today.map((c) => c.recipeId),
    getRecipe,
  );
  // Newest first.
  const history = useMemo(() => [...cooked].sort((a, b) => b.date.localeCompare(a.date)), [cooked]);

  // This month, Monday first: cooked days, today, and the days still to come.
  const cookedDays = new Set(cooked.map((c) => dayKey(new Date(c.date))));
  const year = now.getFullYear();
  const month = now.getMonth();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const monthDinners = cooked.filter((c) => {
    const d = new Date(c.date);
    return d.getFullYear() === year && d.getMonth() === month;
  }).length;
  const GAP = 6;
  const cell = calW ? Math.floor((calW - GAP * 6) / 7) : 0;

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
  const myPhotos = history.filter((c) => !!c.photo);

  // One row per dish, newest first: when you last made it and how it tasted.
  const dishes = useMemo(() => {
    const seen = new Set<string>();
    return history.filter((c) => (seen.has(c.recipeId) ? false : (seen.add(c.recipeId), true)));
  }, [history]);
  const shownDishes = allHistory ? dishes : dishes.slice(0, 5);

  // Four badges: your three newest, then the ones you're closest to earning ("23 / 50").
  const progressOf = (b: (typeof BADGES)[number]) => {
    const [done, needed] = b.count(input);
    return Math.min(done, needed) / needed;
  };
  const earned = fun.badges.map((id) => BADGES.find((b) => b.id === id)).filter((b): b is (typeof BADGES)[number] => !!b);
  const locked = BADGES.filter((b) => !fun.badges.includes(b.id)).sort((a, b) => progressOf(b) - progressOf(a));
  const shownEarned = earned.slice(-3);
  const badgeRow = [...shownEarned, ...locked].slice(0, 4);
  const stickersFound = (fun.stickers ?? []).length;
  const firstName = profile.name.trim().split(/\s+/)[0] ?? '';
  const reminder = profile.reminder;
  const diets = profile.diets.join(', ');

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const rows: { label: string; value: string; color?: string; onPress: () => void; testID: string }[] = [
    // Pro is offered only after your first "Dinner's served".
    ...(isPro || offerPro ? [{ label: 'Pantry Pop Pro', value: isPro ? (trialDaysLeft !== null && trialDaysLeft >= 0 ? 'Free trial' : 'Active') : 'Try free', color: isPro ? night.green : night.pink, onPress: () => (isPro ? router.push('/settings') : showPaywall('settings')), testID: 'row-pro' }] : []),
    { label: 'Dinner reminder', value: reminder?.enabled ? (perm === 'denied' ? 'Notifications off' : timeLabel(reminder.time)) : 'Off', color: reminder?.enabled && perm === 'denied' ? night.amber : undefined, onPress: () => router.push('/reminder'), testID: 'row-reminder' },
    { label: 'Diet & allergies', value: diets || 'None', onPress: () => router.push('/settings'), testID: 'row-diet' },
    { label: 'Settings', value: '', onPress: () => router.push('/settings'), testID: 'row-settings' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: t.layout.screen, paddingBottom: insets.bottom + 40, width: '100%', maxWidth: 700, alignSelf: 'center' }}>
        {/* Back, then you: the avatar, your name and level, and the fox flexing on the right. */}
        <RoundButton icon="back" label="Back" onPress={back} size={40} />
        <View style={styles.top}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={[styles.avatar, { backgroundColor: night.lilac }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text style={[t.type.largeTitle, { color: night.onBright, fontSize: 38, lineHeight: 44 }]}>{(firstName[0] ?? '?').toUpperCase()}</Text>
            </View>
            <Text style={[t.type.largeTitle, { color: t.colors.label, marginTop: 14 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
              {firstName || 'You'}
            </Text>
            {/* Two short lines, never a bad wrap: the title, then level and XP. */}
            <MonoLabel color={night.lilac} style={{ marginTop: 4 }} numberOfLines={1}>
              {lvl.title}
            </MonoLabel>
            <MonoLabel style={{ marginTop: 2 }} numberOfLines={1}>{`Level ${lvl.level} · ${xp} XP`}</MonoLabel>
          </View>
          <Mascot pose="fistpump" size={FOX_SIZE.side} shadow style={{ marginRight: -14, marginTop: -30 }} />
        </View>

        {/* XP toward the next level. */}
        <View style={{ marginTop: 18 }} accessible accessibilityLabel={`${xp} XP. ${lvl.next ? `${lvl.toNext} XP to ${lvl.next.title}. Next reward: the ${levelSticker(lvl.level + 1)?.name ?? ''} sticker` : 'Top level'}`} testID="xp-label">
          <Bar value={lvl.progress} color={night.lilac} height={10} />
          <View style={styles.between}>
            <MonoLabel>{lvl.next ? `${lvl.toNext} XP to ${lvl.next.title}` : 'Top level'}</MonoLabel>
            {lvl.next && <MonoLabel color={night.lilac}>{`Next: ${levelSticker(lvl.level + 1)?.name ?? lvl.next.title}`}</MonoLabel>}
          </View>
        </View>

        {/* The streak and this month: cooked days saffron, today outlined pink, the days to come dim. */}
        <Card style={styles.streakCard}>
          <View style={styles.streakHead} accessible accessibilityLabel={`${streak > 0 ? `${streak}-day streak` : 'No streak yet'}${streak > 0 && freezesLeft > 0 ? `, ${freezesLeft} freeze ready` : ''}. ${streakLine}`} testID="streak-card">
            <Icon name="flameFill" size={24} color={streak > 0 ? night.saffron : night.tertiary} />
            <Text style={[t.type.title3, { color: t.colors.label, flex: 1 }]} numberOfLines={1} testID="streak-count">
              {streak > 0 ? `${streak}-day streak` : 'No streak yet'}
            </Text>
            {streak > 0 && freezesLeft > 0 && (
              <View style={[styles.pill, { backgroundColor: night.skyTint, borderColor: night.skyLine }]} testID="streak-freeze">
                <Icon name="snowflake" size={14} color={night.sky} />
                <Text style={[t.type.subhead, { color: night.sky, fontFamily: fonts.interSemi }]}>{`${freezesLeft} freeze ready`}</Text>
              </View>
            )}
          </View>
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 6 }, t.noWidows.style]} {...t.noWidows.props}>
            {noWidow(streakLine)}
          </Text>

          <MonoLabel style={{ marginTop: 18 }}>{now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</MonoLabel>
          <View style={[styles.calRow, { gap: GAP, marginTop: 10 }]}>
            {LETTERS.map((l, i) => (
              <Text key={i} style={[styles.calLetter, { width: cell || undefined, flex: cell ? undefined : 1 }]}>
                {l}
              </Text>
            ))}
          </View>
          <View style={[styles.calGrid, { gap: GAP, marginTop: 6 }]} onLayout={(e) => setCalW(e.nativeEvent.layout.width)} accessibilityLabel={`This month: cooked on ${[...cookedDays].filter((k) => new Date(k).getMonth() === month && new Date(k).getFullYear() === year).length} days`} testID="calendar">
            {cell > 0 &&
              cells.map((n, i) => {
                if (n === null) return <View key={`x${i}`} style={{ width: cell, height: cell }} />;
                const d = new Date(year, month, n);
                const done = cookedDays.has(dayKey(d));
                const isToday = n === now.getDate();
                const future = n > now.getDate();
                return (
                  <View
                    key={n}
                    style={[
                      styles.calCell,
                      { width: cell, height: cell, backgroundColor: done ? night.saffron : night.raised, opacity: future ? 0.4 : 1 },
                      isToday && { borderWidth: 2, borderColor: night.pink },
                    ]}
                  >
                    <Text style={[styles.calNum, { color: done ? night.onBright : isToday ? night.text : night.secondary }]}>{n}</Text>
                  </View>
                );
              })}
          </View>
          <View style={styles.legend}>
            <View style={[styles.legendDot, { backgroundColor: night.saffron }]} />
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{`Cooked · ${nb(monthDinners, monthDinners === 1 ? 'dinner' : 'dinners')}`}</Text>
            <View style={[styles.legendDot, { borderWidth: 2, borderColor: night.pink, marginLeft: 14 }]} />
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>Today</Text>
          </View>
        </Card>

        {/* Badges: your three newest, then the next to earn ("23 / 50"). Tap one for what it takes. */}
        <View style={[styles.between, { marginTop: 28, marginBottom: 14 }]}>
          <Text style={[t.type.title2, { color: t.colors.label }]}>Badges</Text>
          <PressableScale onPress={() => {
              setShowAll(!showAll);
              setAllStickers(!showAll);
            }} accessibilityRole="button" accessibilityLabel={showAll ? 'Hide all badges' : 'See all badges'} hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}>
            <MonoLabel>{showAll ? 'Hide' : `See all ${BADGES.length}`}</MonoLabel>
          </PressableScale>
        </View>
        <View style={styles.badges} testID="badge-row">
          {badgeRow.map((b) => {
            const got = fun.badges.includes(b.id);
            const [done, needed] = b.count(input);
            return (
              <PressableScale
                key={b.id}
                onPress={() => toast({ message: got ? `${b.title}: ${b.hint}. Done!` : `${b.title}: ${b.hint} to earn it.`, icon: got ? b.icon : 'lock', tone: 'info' })}
                accessibilityRole="button"
                accessibilityLabel={got ? `${b.title}, earned` : `${b.title}, not earned yet. ${Math.min(done, needed)} of ${needed}. ${b.hint}.`}
                style={styles.badgeCell}
              >
                {/* Locked: the real badge, greyed out, with a small lock (so you want to earn it). */}
                <View>
                  <View style={[styles.badgeCoin, { backgroundColor: got ? badgeColor(b.id) : night.raised }, !got && { opacity: 0.55 }]}>
                    <Icon name={b.icon} size={26} color={got ? night.onBright : night.secondary} weight="bold" />
                  </View>
                  {!got && (
                    <View style={[styles.badgeLock, { backgroundColor: night.card, borderColor: night.bg }]}>
                      <Icon name="lock" size={11} color={night.text} weight="bold" />
                    </View>
                  )}
                </View>
                {/* Two lines reserved for every name, so the "0 / 10" counts line up. */}
                <Text style={[styles.badgeName, { color: got ? t.colors.label : t.colors.secondaryLabel }]} numberOfLines={2}>
                  {b.title}
                </Text>
                {!got && (
                  <MonoLabel style={{ marginTop: 2 }}>
                    {`${Math.min(done, needed)} / ${needed}`}
                  </MonoLabel>
                )}
              </PressableScale>
            );
          })}
        </View>
        {showAll && (
          <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 16 }}>
            <Section>
              {BADGES.map((b, i) => {
                const got = fun.badges.includes(b.id);
                const [done, needed] = b.count(input);
                return (
                  <View key={b.id}>
                    {i > 0 && <Separator inset={64} />}
                    <View style={styles.badgeRow} accessible accessibilityLabel={`${b.title}. ${b.hint}. ${got ? 'Earned' : `${Math.min(done, needed)} of ${needed}`}.`}>
                      <View style={[styles.badgeRowIcon, { backgroundColor: got ? badgeColor(b.id) : night.raised }]}>
                        <Icon name={b.icon} size={18} color={got ? night.onBright : night.tertiary} weight="bold" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[t.type.headline, { color: t.colors.label }]}>{b.title}</Text>
                        <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{b.hint}</Text>
                      </View>
                      {got ? (
                        <Icon name="check" size={16} color={night.green} weight="bold" />
                      ) : (
                        <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, fontVariant: ['tabular-nums'] }]}>
                          {Math.min(done, needed)} of {needed}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </Section>
          </Animated.View>
        )}

        {/* Pro, the dinner reminder, diet, Settings. */}
        <Card style={styles.rows}>
          {rows.map((r, i) => (
            <View key={r.label}>
              {i > 0 && <Divider />}
              <PressableScale onPress={r.onPress} accessibilityRole="button" accessibilityLabel={r.value ? `${r.label}, ${r.value}` : r.label} style={[styles.row]} testID={r.testID}>
                <Text style={[t.type.item, { color: t.colors.label, flex: 1 }]}>{r.label}</Text>
                {!!r.value && (
                  <Text style={[t.type.body, { color: r.color ?? t.colors.secondaryLabel, flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
                    {r.value}
                  </Text>
                )}
                <Icon name="chevronRight" size={14} color={t.colors.secondaryLabel} />
              </PressableScale>
            </View>
          ))}
        </Card>

        {/* Sticker book: one sometimes turns up after cooking. Hidden until you find your first. */}
        {stickersFound > 0 && (
          <PopCard style={{ marginTop: 16 }} contentStyle={allStickers ? styles.stickerBook : styles.stickerRow} testID="sticker-book">
            {(allStickers ? stickers : [...stickers].sort((a, b) => Number((fun.stickers ?? []).includes(b.id)) - Number((fun.stickers ?? []).includes(a.id))).slice(0, 4)).map((st, i) => {
              const got = (fun.stickers ?? []).includes(st.id);
              return (
                // Opening the whole book: the new stickers drift up and fade in (a short stagger); hiding fades them out.
                <Animated.View key={st.id} entering={allStickers ? enter(i, reduceMotion) : undefined} exiting={allStickers ? FadeOut.duration(140) : undefined} style={allStickers ? styles.stickerCell : styles.stickerSmall} accessible accessibilityLabel={got ? `${st.name} sticker` : 'Sticker not found yet'}>
                  <View style={[styles.stickerDisc, !allStickers && styles.stickerDiscSmall, got ? { backgroundColor: t.pop[st.color], borderColor: t.colors.border } : { backgroundColor: t.pop.lilacTint, borderColor: t.pop.lilac, borderStyle: 'dashed' }]}>
                    <Icon name={st.icon} size={allStickers ? 22 : 18} color={got ? night.onBright : t.pop.lilac} weight="bold" />
                  </View>
                  {allStickers && (
                    <Text style={[t.type.caption2, { color: got ? t.pop.ink : t.pop.inkMuted, textAlign: 'center' }]} numberOfLines={2}>
                      {got ? st.name : '?'}
                    </Text>
                  )}
                </Animated.View>
              );
            })}
          </PopCard>
        )}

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

        {/* My dishes: every plate you snapped, newest first. */}
        {myPhotos.length > 0 && (
          <>
            <SectionHeader title="My dishes" subtitle={nb(myPhotos.length, myPhotos.length === 1 ? 'photo' : 'photos')} />
            <View style={styles.gallery} testID="my-dishes">
              {myPhotos.slice(0, 9).map((c) => (
                <PressableScale key={c.date} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: c.recipeId } })} accessibilityLabel={`Your ${getRecipe(c.recipeId)?.title ?? 'dish'}`} style={styles.galleryItem}>
                  <PhotoFrame uri={c.photo!} radius={14} style={StyleSheet.absoluteFill} />
                </PressableScale>
              ))}
            </View>
          </>
        )}


        {/* Cooking history: one outlined row per dish */}
        <SectionHeader title="Cooking history" subtitle={dishes.length ? 'Your dishes, newest first' : undefined} />
        {dishes.length === 0 ? (
          // One compact row with the next step: cook tonight's pick.
          <PressableScale
            onPress={() => tonight && router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })}
            disabled={!tonight}
            scaleTo={0.98}
            accessibilityLabel={tonight ? `Your first dish shows up here. Cook tonight’s pick: ${tonight.recipe.title}` : 'Your first dish shows up here'}
            style={[styles.emptyHistory, { backgroundColor: night.card }]}
            testID="history-empty"
          >
            <Mascot pose="doze" size={44} mood="still" popIn={false} />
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
                      <Text style={[t.type.title3, { color: t.colors.label, fontSize: 17, lineHeight: 21 }]} numberOfLines={3}>
                        {r.title}
                      </Text>
                      <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]}>
                        {day}
                        {said}
                      </Text>
                    </View>
                  </PressableScale>
                  <PopIconButton icon="restart" color={t.pop.sunshine} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: r.id } })} accessibilityLabel="Cook again" accessibilityHint={`Cooks ${r.title} again`} />
                </PopCard>
              );
            })}
            {dishes.length > 5 && <Button label={allHistory ? 'Show less' : `Show all ${dishes.length}`} variant="plain" size="medium" onPress={() => setAllHistory((v) => !v)} />}
          </View>
        )}

        {/* Pro goals: small, at the bottom. Off until you turn them on (turn them off in Settings). */}
        {(isPro || offerPro) && <SectionHeader title="Daily goals" />}
        {!isPro && !offerPro ? null : isPro && !goalsOn(goals) ? (
          <PopCard color={t.pop.skyTint} radius={20} contentStyle={styles.goalsSmall}>
            <Text style={[styles.goalsText, { color: t.colors.label }]}>Track protein and calories from the meals you cook. Optional.</Text>
            <PopButton label="Set my goals" icon="target" size="small" color={t.pop.white} onPress={() => setGoals({ ...goals, on: true })} style={styles.goalsBtn} testID="goals-on" />
          </PopCard>
        ) : !isPro ? (
          <PopCard color={t.pop.skyTint} radius={20} contentStyle={styles.goalsSmall}>
            {/* Row 1: the crown and the text, using the full width. Row 2: the Pro button under the text. */}
            <View style={styles.goalsRow}>
              <View style={[styles.crown, { backgroundColor: t.pop.white, borderColor: t.colors.border }]}>
                <Icon name="crown" size={20} color={t.pop.ink} />
              </View>
              <Text style={[styles.goalsText, { color: t.colors.label }]} numberOfLines={2}>
                Set protein &amp; calorie goals
              </Text>
            </View>
            <PopButton label="Pro" icon="lock" size="small" color={t.pop.white} onPress={() => showPaywall('goals')} accessibilityLabel="Unlock daily goals with Pro" style={styles.goalsBtn} />
          </PopCard>
        ) : (
          <Section>
            <GoalRow label="Protein" unit="g" eaten={eaten.protein} goal={goals.protein} color={t.colors.protein} goalName="protein goal" onEdit={() => setGoalsSheet(true)} />
            <Separator />
            <GoalRow label="Calories" unit="kcal" eaten={eaten.calories} goal={goals.calories} color={t.colors.carbs} goalName="calorie goal" onEdit={() => setGoalsSheet(true)} />
          </Section>
        )}

        {/* Changing the goals: a sheet with a stepper for each (tap ± or hold; tap the number to type). */}
        <BottomSheet visible={goalsSheet} onClose={() => setGoalsSheet(false)} accessibilityLabel="Daily goals">
          {(close) => (
            <View style={styles.sheet}>
              <Text style={[t.type.title2, { color: t.colors.label }]}>Daily goals</Text>
              <View style={styles.sheetRow}>
                <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]}>Protein (g)</Text>
                <Stepper value={goals.protein} onChange={(v) => setGoals({ ...goals, protein: v, on: true })} min={40} max={300} step={5} label="protein goal" editable />
              </View>
              <View style={styles.sheetRow}>
                <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]}>Calories (kcal)</Text>
                <Stepper value={goals.calories} onChange={(v) => setGoals({ ...goals, calories: v, on: true })} min={1000} max={5000} step={50} label="calorie goal" editable />
              </View>
              <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>Meals you finish in Cook Mode count toward today, one serving each. Recipe nutrition is estimated.</Text>
              <PopButton label="Done" onPress={close} testID="goals-done" />
            </View>
          )}
        </BottomSheet>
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


/** Each badge's color once earned. */
const BADGE_COLORS: Record<string, string> = { 'first-dish': night.sky, 'on-a-roll': night.saffron, explorer: night.green, 'ten-club': night.lilac, 'fifty-club': night.amber, writer: night.pink, planner: night.sky, shopper: night.green, collector: night.pink, 'weeknight-hero': night.amber, 'best-friends': night.lilac };
const badgeColor = (id: string) => BADGE_COLORS[id] ?? night.saffron;

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 12 },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 10 },
  streakCard: { marginTop: 22, padding: 18 },
  streakHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  calRow: { flexDirection: 'row' },
  calLetter: { fontFamily: fonts.mono, fontSize: 12, color: night.tertiary, textAlign: 'center' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  calNum: { fontFamily: fonts.mono, fontSize: 13 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  legendDot: { width: 12, height: 12, borderRadius: 4 },
  badges: { flexDirection: 'row', gap: 8 },
  badgeCell: { flex: 1, alignItems: 'center', gap: 8, minHeight: 44 },
  badgeName: { fontFamily: fonts.interSemi, fontSize: 13, lineHeight: 17, minHeight: 34, textAlign: 'center' },
  badgeLock: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badgeCoin: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  rows: { marginTop: 28, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58 },
  // "33 of 285 g" and the Edit button on one line (the button keeps its 44pt tap height without adding space).
  goalLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: -6 },
  sheet: { paddingHorizontal: 16, paddingTop: 8, gap: 16 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  kitchen: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 16, paddingHorizontal: 12 },
  // Three equal columns, each centered: a 40pt-high top (big number or the favorite's photo) and a one-line label.
  kitchenCol: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  kitchenTop: { height: 40, alignItems: 'center', justifyContent: 'center' },
  kitchenLabel: { textAlign: 'center', alignSelf: 'stretch' },
  kitchenNum: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  galleryItem: { width: '31.5%', aspectRatio: 1 },
  stickerBook: { flexDirection: 'row', flexWrap: 'wrap', padding: 12, rowGap: 12 },
  stickerCell: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  stickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 12, paddingHorizontal: 12 },
  stickerSmall: { alignItems: 'center' },
  stickerDiscSmall: { width: 40, height: 40, borderRadius: 20 },
  stickerDisc: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
  badgeRowIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyHistory: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderCurve: 'continuous' },
  emptyHistoryIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12 },
  historyMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: 76 },
  historyThumb: { width: 56, height: 56 },
  goalsSmall: { padding: 16, gap: 10 },
  goalsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  goalsBtn: { alignSelf: 'flex-start', marginLeft: 56 },
  crown: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  goalsText: { flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  goal: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
});
