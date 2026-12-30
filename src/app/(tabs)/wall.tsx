/**
 * The Wall (design 25): every dinner you stamped (its photo with the stamp on it), newest first by month, and your
 * weeks in a row. Tapping one opens the recipe on that date. Settings open from your initial, top right.
 */
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Plate, Pop, Stamp } from '../../components/brio';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Text';
import { onTabReselect, useTabBarSpace } from '../../navigation/tabs';
import type { CookedEntry } from '../../data/mock';
import { recipePhotos } from '../../data/recipePhotos';
import { byMonth } from '../../lib/cookedDish';
import { runOf } from '../../lib/run';
import { milestone } from '../../lib/milestones';
import { shortDate } from '../../lib/shareCards';
import { useMilestones } from '../../lib/useMilestones';
import { useRecap } from '../../lib/useRecap';
import { MilestoneStamp } from '../../components/brio/MilestoneStamp';
import { photoUri } from '../../lib/photos';
import { dinnerStamp } from '../../lib/stampSeed';
import { takeStampPop } from '../../state/stampPop';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';
import { PressableScale } from '../../components/ui/PressableScale';

export default function Wall() {
  const { profile, cooked, getRecipe, fun, rememberStamps } = useStore();
  // Milestone stamps, from your real history. Ones earned before this existed are remembered quietly, with no fuss.
  const ms = useMilestones();
  const week = useRecap().recap;
  useEffect(() => rememberStamps(ms.earned), [ms.earned, rememberStamps]);
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const list = useRef<FlatList>(null);
  // Just stamped a dinner: its stamp pops in when you land here.
  const [fresh, setFresh] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      const d = takeStampPop();
      if (d) setFresh(d);
    }, []),
  );
  useEffect(() => onTabReselect((tab) => tab === 'wall' && list.current?.scrollToOffset({ offset: 0, animated: true })), []);

  const initial = profile.name.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase();
  const name = profile.name.trim().split(/\s+/)[0]?.toLowerCase();
  const run = runOf(cooked.map((c) => c.date), fun.passWeeks ?? [], new Date()).count;
  // Two to a row, a heading before each month.
  const rows = byMonth(cooked, new Date()).flatMap((m): ReturnType<typeof byMonth> => [
    { key: m.key, label: m.label, items: [] },
    ...Array.from({ length: Math.ceil(m.items.length / 2) }, (_, i) => ({ key: m.items[i * 2].date, label: '', items: m.items.slice(i * 2, i * 2 + 2) })),
  ]);
  const cell = Math.floor((Math.min(width, 700) - 32 - 16) / 2);
  const photo = Math.min(cell - 20, 150);
  const stamp = Math.round(photo * 0.58);
  const col = Math.floor((Math.min(width, 700) - 32 - 2 * 8) / 3);
  const earnedCount = ms.status.filter((s) => s.earnedAt).length;

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: tabSpace + 16 }}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.top}>
              {/* In development only: hold the title to open the dev page (restart onboarding there). */}
              <Text style={[type.xl, styles.title]} accessibilityRole="header" onLongPress={__DEV__ ? () => router.push('/dev-brio') : undefined} suppressHighlighting>
                Wall
              </Text>
              <Pressable onPress={() => router.push('/share-card')} accessibilityRole="button" accessibilityLabel="Share my Wall" style={styles.you} testID="wall-share">
                <Icon name="share" size={17} color={color.ink} />
              </Pressable>
              <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Settings" style={styles.you} testID="wall-settings">
                {/* No name yet: a person. */}
                {initial ? <Text style={type.button}>{initial}</Text> : <Icon name="person" size={18} color={color.ink} />}
              </Pressable>
            </View>
            {cooked.length > 0 && (
              <View style={styles.stats} testID="wall-stats">
                <View style={styles.stat}>
                  <Text style={type.number}>{cooked.length}</Text>
                  <Text style={[type.footnote, styles.mute]}>{cooked.length === 1 ? 'dinner cooked' : 'dinners cooked'}</Text>
                </View>
                <View style={[styles.stat, styles.line]}>
                  <Text style={type.number}>{run}</Text>
                  <Text style={[type.footnote, styles.mute]}>{run === 1 ? 'week in a row' : 'weeks in a row'}</Text>
                </View>
              </View>
            )}
            {week.dinners > 0 && (
              <Pressable onPress={() => router.push({ pathname: '/share-card', params: { week: week.week } })} style={styles.weekLink} accessibilityRole="button" accessibilityLabel="Your week in the kitchen. Open it to share" testID="wall-recap">
                <Text style={type.bodyBold}>Your week in the kitchen</Text>
                <Text style={[type.footnote, styles.mute]}>{`${week.dinners} ${week.dinners === 1 ? 'dinner' : 'dinners'}${week.rescued ? `, ${week.rescued} rescued` : ''}`}</Text>
              </Pressable>
            )}
            <View style={styles.stamps} testID="wall-milestones">
              <View style={styles.stampsHead}>
                <Text style={type.m} accessibilityRole="header">Stamps</Text>
                <Text style={[type.footnote, styles.mute]}>{`${earnedCount} of ${ms.status.length}`}</Text>
              </View>
              <View style={styles.stampGrid}>
                {ms.status.map((s) => {
                  const m = milestone(s.id);
                  const earned = !!s.earnedAt;
                  const when = s.earnedAt ? shortDate(s.earnedAt) : '';
                  return (
                    <Pressable
                      key={s.id}
                      disabled={!earned}
                      onPress={() => router.push({ pathname: '/share-card', params: { stamp: s.id } })}
                      style={[styles.stampCell, { width: col }]}
                      accessibilityRole={earned ? 'button' : 'text'}
                      accessibilityLabel={earned ? `${m.title} stamp, earned ${when}. Share it` : `${m.title}, locked. ${m.how}${s.need > 1 ? `. ${s.have} of ${s.need}` : ''}`}
                      testID={earned ? 'milestone-earned' : 'milestone-locked'}>
                      <MilestoneStamp id={s.id} size={Math.min(col - 14, 84)} locked={!earned} />
                      <Text style={[styles.stampTitle, !earned && styles.stampLocked]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{m.title}</Text>
                      <Text style={styles.stampNote} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                        {earned ? when : `${m.how}${s.need > 1 && s.have > 0 ? ` · ${s.have}/${s.need}` : ''}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty} testID="wall-empty">
            <View style={styles.hole} />
            <Text style={[type.m, styles.center]}>No stamps yet.</Text>
            <Text style={[type.callout, styles.center, styles.mute]}>Cook a dinner and stamp it. It lands here.</Text>
            <Button label="See tonight’s dinner" onPress={() => router.push('/')} style={{ marginTop: 16, alignSelf: 'stretch' }} />
          </View>
        }
        renderItem={({ item: row }) =>
          row.label ? (
            <Text style={[type.m, styles.month]} accessibilityRole="header" testID="wall-month">
              {row.label}
            </Text>
          ) : (
            <View style={styles.row}>
              {row.items.map((item: CookedEntry) => {
                const mark = dinnerStamp(item);
                const recipe = getRecipe(item.recipeId);
                const title = recipe?.title ?? item.title ?? 'A dinner you cooked';
                // Your photo of that night; else the dish's picture, as it is now or as it was.
                const uri = item.photo ?? (recipe?.image && typeof recipe.image === 'object' ? recipe.image.uri : item.image);
                const source = uri ? { uri: photoUri(uri) } : (recipePhotos[item.recipeId]?.square ?? (recipe?.image || undefined));
                return (
                  <PressableScale haptic="tap"
                    key={item.date}
                    // A removed recipe has nothing to open.
                    disabled={!recipe}
                    onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.recipeId, cooked: item.date } })}
                    style={[styles.cell, { width: cell }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${title}, cooked ${mark.day} ${mark.month}`}
                    testID="wall-stamp">
                    <View style={{ width: photo, height: photo }}>
                      <Plate source={source} name={title} mark={recipe?.source === 'tiktok' || recipe?.source === 'instagram' || recipe?.source === 'youtube' || recipe?.source === 'web' ? recipe.source : 'own'} size={photo} soft={{ blurhash: typeof source === 'number' ? recipePhotos[item.recipeId]?.squareBlurhash : undefined }} />
                      <View style={styles.mark}>
                        <Pop on={fresh === item.date} from={1.5} delay={250}>
                          <Stamp size={stamp} seed={mark.seed} day={mark.day} month={mark.month} ring={name ? `cooked by ${name}` : 'cooked'} backing />
                        </Pop>
                      </View>
                    </View>
                    <Text style={styles.name} numberOfLines={2}>
                      {title}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          )
        }
      />
      <View style={[styles.statusBar, { height: insets.top }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.paper },
  head: { marginBottom: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  you: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1.5, borderTopColor: color.ink },
  stat: { flex: 1 },
  line: { borderLeftWidth: 1, borderLeftColor: color.line, paddingLeft: 12 },
  mute: { color: color.ink2 },
  stamps: { marginTop: 20 },
  weekLink: { marginTop: 14, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, backgroundColor: color.butter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stampsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stampCell: { alignItems: 'center', paddingVertical: 6 },
  stampTitle: { marginTop: 6, fontSize: 13, lineHeight: 17, fontWeight: '700', color: color.ink, textAlign: 'center' },
  stampLocked: { color: color.ink3 },
  stampNote: { marginTop: 1, fontSize: 12, lineHeight: 15, color: color.ink2, textAlign: 'center' },
  month: { marginBottom: 12 },
  row: { flexDirection: 'row', gap: 16 },
  cell: { alignItems: 'center', marginBottom: 20 },
  mark: { position: 'absolute', right: -10, bottom: -8 },
  name: { marginTop: 12, fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center', color: color.ink },
  empty: { alignItems: 'center', gap: 6, paddingTop: 40 },
  hole: { width: 108, height: 108, borderRadius: 54, borderWidth: 2, borderStyle: 'dashed', borderColor: color.line, marginBottom: 10 },
  center: { textAlign: 'center' },
});
