/**
 * Finished (design 24): the dish, then hold to stamp it. The stamp is what records the dinner (history, the Wall,
 * your weeks in a row). After it: how it was, your photo, and onto the Wall.
 */
import { markOf } from '../../lib/photoMark';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Rating, Recipe } from '../../data/mock';
import { recipePhotos } from '../../data/recipePhotos';
import { mondayOf } from '../../lib/dinnerPlan';
import { runOf } from '../../lib/run';
import { earnedBy, milestone, type MilestoneId } from '../../lib/milestones';
import { useMilestones } from '../../lib/useMilestones';
import { MilestoneStamp } from './MilestoneStamp';
import { addDays, dayKey } from '../../lib/firstWeek';
import { haptics } from '../../lib/haptics';
import { takePhoto } from '../../lib/photos';
import { dustStage } from '../../lib/dust';
import { playSound } from '../../lib/sounds';
import { dinnerStamp } from '../../lib/stampSeed';
import { useDust } from '../../lib/useDust';
import { popStamp } from '../../state/stampPop';
import { rememberFinish, forgetFinish, handFinish, type FinishEntry } from '../../state/finishReturn';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';
import { Icon } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { useToast } from '../ui/Toast';
import { Button } from './Button';
import { Chip } from './Chip';
import { DustBlow } from './Dust';
import { useCompact } from './compact';
import { HoldButton } from './HoldButton';
import { Grain } from './Screen';
import { Plate } from './Plate';
import { Stamp } from './stamp/Stamp';
import { useStampFeel } from './stamp/useStampFeel';

const RATINGS: { value: Rating; label: string }[] = [
  { value: 'amazing', label: 'Loved it' },
  { value: 'yum', label: 'Good' },
  { value: 'meh', label: 'Not again' },
];

type Props = {
  recipe: Recipe;
  servings: number;
  /** The dinner once it's stamped. */
  entry: FinishEntry | null;
  onStamp: () => void;
  onRate: (r: Rating) => void;
  onPhoto: (uri: string) => void;
  /** Leave for Today. */
  onClose: () => void;
};

export function Finish({ recipe, servings, entry, onStamp, onRate, onPhoto, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = useCompact();
  const toast = useToast();
  const { cooked, getRecipe, profile, fun, rememberStamps } = useStore();
  const ms = useMilestones();
  // Pressed only the first time; back from the camera it is simply there.
  const [fresh] = useState(!entry);
  const [now] = useState(() => new Date());
  // The dish as it was: your photo becomes the recipe's cover, and shows here over it.
  const [before] = useState(recipe);
  const mine = cooked.find((c) => c.date === entry?.date);
  // A save that gathered dust: it shows on the plate until the stamp lands, then blows off. How long it waited stays as a line.
  const { rescue } = useDust();
  const [rescued] = useState(() => rescue(recipe, entry?.date));
  const [blown, setBlown] = useState(false);
  // Holding: the plate and stamp shake more the longer you hold. The stamp landing: the whole screen shakes once. (Shared with the deal.)
  const { hold, shake, jolt, landed } = useStampFeel();

  const monday = mondayOf(now);
  const week = Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)));
  const count = cooked.filter((c) => week.includes(dayKey(new Date(c.date)))).length;
  const run = runOf(cooked.map((c) => c.date), fun.passWeeks ?? [], now).count;
  const name = profile.name.trim().split(/\s+/)[0]?.toLowerCase();
  const stamp = entry ? dinnerStamp({ date: entry.date, recipeId: recipe.id }) : undefined;

  // Stamps this very dinner earned: shown once, when the dinner is stamped (never again on a later visit).
  const [savedAtOpen] = useState(ms.saved);
  const entryDate = entry?.date;
  const unlocked: MilestoneId[] = fresh && entryDate ? earnedBy(entryDate, ms.status, savedAtOpen) : [];
  const unlockKey = unlocked.join();
  useEffect(() => {
    if (!entryDate) return;
    rememberStamps(ms.earned);
    if (!unlockKey) return;
    const t = setTimeout(() => {
      haptics.success();
      playSound('celebrate');
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryDate, unlockKey]);

  // The plate gives way to what is under it (a new stamp, the rescued line), so the rating always fits above the buttons.
  const extra = (rescued !== null ? 26 : 0) + (unlocked.length ? (compact ? 74 : 86) : 0);
  const size = Math.round(Math.max(130, Math.min(width - 72, height * 0.33, 300, height - insets.top - insets.bottom - (compact ? 398 : 430) - extra)));
  const stampSize = Math.round(size * 0.58);

  // iOS can take this screen away while the camera is open.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const snap = async () => {
    // iOS may close the app behind the camera: remember where we were.
    if (entry) void rememberFinish({ recipeId: recipe.id, servings, entry });
    try {
      const uri = await takePhoto();
      if (uri) {
        onPhoto(uri);
        haptics.success();
        toast({ message: recipe.discover ? 'Photo saved' : 'Set as recipe photo', icon: 'camera' });
      }
    } catch {
      toast({ message: 'Couldn’t open the camera', tone: 'warning' });
    }
    void forgetFinish();
    if (!here.current && entry) {
      handFinish({ recipeId: recipe.id, servings, entry, at: Date.now() });
      router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings), finish: '1' } });
    }
  };
  const toWall = () => {
    void forgetFinish();
    if (entry) popStamp(entry.date);
    router.dismissTo('/wall');
  };

  return (
    <Animated.View style={[styles.page, { paddingTop: insets.top + 6 }, jolt]}>
      <StatusBar style="dark" />
      {/* The big moment: a butter sky behind the top bar, ending partway down the plate, like on Today. */}
      <View pointerEvents="none" style={[styles.sky, { height: insets.top + (compact ? 190 : 235) }]}>
        <Grain />
      </View>
      <View style={styles.top}>
        <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close" testID="finish-close">
          <Icon name="close" size={16} color={color.ink} weight="bold" />
        </Pressable>
        <View style={styles.week} accessible accessibilityLabel={`${count} ${count === 1 ? 'dinner' : 'dinners'} this week`}>
          {week.map((key) => {
            const made = cooked.find((c) => dayKey(new Date(c.date)) === key);
            const dish = getRecipe(made?.recipeId);
            return (
              <View key={key} style={[styles.dot, !!made && !dish && styles.made, key === dayKey(now) && styles.today]}>
                {dish && <Plate source={recipePhotos[dish.id]?.square ?? dish.image} name={dish.title} mark={markOf(dish)} size={22} />}
              </View>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false}>
        {/* Always this tall, so nothing moves when the stamp lands; the chip never sits on the plate. */}
        <View style={{ height: 36, marginTop: compact ? 8 : 16, marginBottom: compact ? 8 : 12 }}>
          {!!entry && (
    <Pressable onPress={() => void snap()} style={styles.photo} accessibilityRole="button" accessibilityLabel={mine?.photo ? 'Change the photo of your plate' : 'Add a photo of your plate'} testID="finish-photo">
      <Icon name="camera" size={15} color={color.ink} />
      <Text maxFontSizeMultiplier={1.1} style={styles.photoText}>{mine?.photo ? 'Change photo' : 'Add photo'}</Text>
    </Pressable>
  )}
        </View>
        <Animated.View style={[{ width: size, height: size }, shake]}>
          <View style={[styles.plate, { width: size, height: size, borderRadius: size / 2 }]}>
            {mine?.photo ? (
              <PhotoFrame uri={mine.photo} radius={size / 2} style={{ width: size, height: size }} accessibilityLabel="Your photo of the dish" />
            ) : (
              <PhotoFrame recipe={before} square={!!before.image} radius={size / 2} style={{ width: size, height: size }} />
            )}
            {fresh && rescued !== null && <DustBlow play={blown} stage={dustStage(rescued) as 1 | 2 | 3} seed={recipe.id} radius={size / 2} size={size} />}
          </View>
          {!!stamp && (
            <View style={[styles.stamp, { width: stampSize, height: stampSize }]}>
              <Stamp press={fresh} onImpact={() => { landed(); if (fresh && rescued !== null) { setBlown(true); haptics.tap(); setTimeout(() => playSound('celebrate'), 350); } }} size={stampSize} seed={stamp.seed} day={stamp.day} month={stamp.month} ring={name ? `cooked by ${name}` : 'cooked'} backing label={`Stamped: cooked ${stamp.day} ${stamp.month}`} />
            </View>
          )}
        </Animated.View>

        <Text style={[compact ? type.l : type.xl, styles.title]} accessibilityRole="header" testID="finish-title">
          {entry ? `That’s ${count} this week.` : 'Dinner’s served.'}
        </Text>
        <Text style={[type.callout, styles.sub]}>{entry ? (run > 1 ? `${run} weeks in a row.` : count === 1 ? 'Your run has started.' : 'Week 1 of your run.') : `${recipe.title}. Stamp it to keep it on your Wall.`}</Text>

        {!!entry && rescued !== null && (
          <Animated.View entering={FadeIn.duration(250).delay(fresh ? 700 : 0)}>
            <Text style={[type.callout, styles.rescued]} testID="finish-rescued">{`Rescued after ${rescued} ${rescued === 1 ? 'day' : 'days'}.`}</Text>
          </Animated.View>
        )}

        {unlocked.map((id) => (
          <Animated.View key={id} entering={FadeIn.duration(260).delay(900)} style={styles.unlock} accessible accessibilityLabel={`New stamp: ${milestone(id).title}`} testID="finish-unlock">
            <Animated.View entering={ZoomIn.delay(900).springify().damping(9).stiffness(170)}>
              <MilestoneStamp id={id} size={compact ? 64 : 76} />
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={[type.footnote, styles.unlockKicker]}>New stamp</Text>
              <Text style={type.bodyBold} numberOfLines={1}>{milestone(id).title}</Text>
              <Pressable onPress={() => router.push({ pathname: '/share-card', params: { stamp: id } })} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Share your ${milestone(id).title} stamp`} testID="unlock-share">
                <Text style={[type.footnote, styles.unlockShare]}>Share it</Text>
              </Pressable>
            </View>
          </Animated.View>
        ))}

        {!!entry && (
          <View style={styles.rate}>
            <Text style={type.bodyBold}>How was it?</Text>
            <View style={styles.ratings}>
              {RATINGS.map((r) => (
                <View key={r.value} testID={`rate-${r.value}`}>
                  <Chip large={!compact} label={r.label} selected={mine?.rating === r.value} onPress={() => onRate(r.value)} />
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom + 6, 16) }]}>
        {entry ? (
          <View style={styles.footRow}>
            <Button label="Share" kind="outline" tight onPress={() => router.push({ pathname: '/share-card', params: { date: entry.date } })} style={{ width: 112 }} testID="finish-share" />
            <Button label="Put it on my wall" tight onPress={toWall} style={{ flex: 1 }} testID="finish-done" />
          </View>
        ) : (
          <View style={styles.center}>
            <HoldButton progress={hold} onDone={onStamp} label="Stamp your dinner" done="Dinner stamped" testID="finish-hold" />
            <Text style={styles.holdLabel}>Hold to stamp it</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.butter, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  week: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  made: { backgroundColor: color.ink, borderColor: color.ink },
  today: { borderColor: color.tomato },
  body: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  plate: { backgroundColor: color.paper, boxShadow: '0px 0px 0px 8px #FFFFFF, 0px 26px 40px -14px rgba(60,30,0,0.45)', overflow: 'hidden' },
  photo: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0px 4px 12px rgba(0,0,0,0.15)' },
  photoText: { fontSize: 14, fontWeight: '600', color: color.ink },
  stamp: { position: 'absolute', right: -20, bottom: -12 },
  title: { alignSelf: 'stretch', textAlign: 'center', marginTop: 24 },
  sub: { textAlign: 'center', color: color.ink2, marginTop: 4 },
  rescued: { textAlign: 'center', fontWeight: '700', color: color.ink, marginTop: 6 },
  unlock: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: color.paper, borderWidth: 1, borderColor: color.line },
  unlockKicker: { color: color.ink2, fontWeight: '700' },
  unlockShare: { color: color.ink, fontWeight: '700', textDecorationLine: 'underline', marginTop: 2 },
  rate: { alignSelf: 'stretch', alignItems: 'center', gap: 10, marginTop: 20 },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  foot: { paddingHorizontal: 16, paddingTop: 8 },
  footRow: { flexDirection: 'row', gap: 10 },
  center: { alignItems: 'center' },
  holdLabel: { ...type.button, fontSize: 17, lineHeight: 22, marginTop: 8 },
});
