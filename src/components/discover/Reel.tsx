/**
 * One recipe in Discover's feed, filling the screen: the photo with a slow Ken Burns zoom (only while it's
 * the one showing), a dark fade under the text, Save / Plan / Share down the right, "Cook this" at
 * the bottom. Photos only: a TikTok's video is never played or downloaded.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { memo, useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { Recipe } from '../../data/mock';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { shareText } from '../../lib/shareText';
import { duration } from '../../lib/text';
import { kenBurns, PRESS } from '../../motion';
import { useStoreGetter, useStoreSelector } from '../../state/store';
import { radii, roles, shade, typography } from '../../theme';
import { useDiscoverSave, useLoadDiscover } from '../DiscoverCard';
import { HeartPop } from '../Feel';
import { Icon } from '../Icon';
import { RecipePhoto } from '../PhotoFrame';
import { Text } from '../Text';
import { Button } from '../ui/Button';
import { PressableScale } from '../ui/PressableScale';
import { cardMeta, SourceBadge, useAddToPlan } from '../ui/RecipeCard';
import { useToast } from '../ui/Toast';

/** A recipe in the feed: one of the app's, or one a creator made (`card`, fetched in full when needed). */
export type ReelItem = { key: string; recipe: Recipe; card?: DiscoverCardData };

export const ownReel = (recipe: Recipe): ReelItem => ({ key: recipe.id, recipe });
export const creatorReel = (card: DiscoverCardData): ReelItem => ({
  key: `discover-${card.id}`,
  card,
  // The whole tall photo fills the screen (the owner's 4:3 crop is for cards).
  recipe: { id: `discover-${card.id}`, title: card.title, image: card.imageUrl ? { uri: card.imageUrl } : null, ingredients: [], steps: [] } as unknown as Recipe,
});

type Props = { item: ReelItem; index: number; /** On screen right now: its photo moves. */ active: boolean; height: number; /** Room for the tab bar. */ bottom: number };

export const Reel = memo(function Reel({ item, index, active, height, bottom }: Props) {
  const { recipe, card } = item;
  const getStore = useStoreGetter();
  const toast = useToast();
  const { save } = useDiscoverSave();
  const load = useLoadDiscover();
  const addToPlan = useAddToPlan();
  // A creator's recipe: your saved copy, if you have one. The app's own: in your favorites or not.
  const savedId = useStoreSelector((s) => (card ? (s.findBySource(card.sourceUrl)?.id ?? null) : s.favorites.includes(recipe.id) ? recipe.id : null));
  const [busy, setBusy] = useState(false);

  /** One thing at a time while a creator's recipe is being fetched. */
  const once = async (run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
    } finally {
      setBusy(false);
    }
  };
  const ready = async () => (card ? load(card) : recipe.id);

  const open = () =>
    once(async () => {
      const id = await ready();
      if (id) router.push({ pathname: '/recipe/[id]', params: { id } });
    });
  const cook = () =>
    once(async () => {
      const id = await ready();
      if (!id) return;
      const { getRecipe, profile } = getStore();
      const servings = profile.household ?? getRecipe(id)?.servings;
      router.push({ pathname: '/cook/[id]', params: { id, ...(servings ? { servings: String(servings) } : {}) } });
    });
  const onSave = () => {
    if (!card) {
      if (getStore().toggleFavorite(recipe.id)) haptics.success();
      return;
    }
    // Saved already: the heart opens your copy (like the cards do).
    if (savedId) return router.push({ pathname: '/recipe/[id]', params: { id: savedId } });
    void once(async () => void (await save(card.id, card.sourceUrl)));
  };
  // The plan holds your own recipes, so a creator's is saved first.
  const plan = () =>
    once(async () => {
      const id = card ? await save(card.id, card.sourceUrl, true) : recipe.id;
      if (id) addToPlan(id);
    });
  const share = async () => {
    const { profile, units } = getStore();
    const message = card ? `${card.title}, by ${card.creatorHandle}\n${card.sourceUrl}` : shareText(recipe, profile.household ?? recipe.servings, units);
    try {
      await Share.share({ title: recipe.title, message });
    } catch {
      toast({ message: 'Sharing isn’t available here', tone: 'warning' });
    }
  };

  const meta = card ? (card.minutes ? `${duration(card.minutes)} · ${card.difficulty ?? 'Easy'}` : null) : cardMeta(recipe);
  const credit = card?.creatorHandle ?? null;
  return (
    <View style={[styles.reel, { height }]} testID={`reel-${index}`}>
      <Pressable
        onPress={open}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={[recipe.title, meta, credit ? `by ${credit}` : null].filter(Boolean).join(', ')}
        accessibilityHint="Opens the recipe. Swipe up for the next one"
        testID={`reel-photo-${index}`}
      >
        <KenBurns active={active} left={index % 2 === 0}>
          <RecipePhoto recipe={recipe} iconSize={96} />
        </KenBurns>
      </Pressable>
      <LinearGradient pointerEvents="none" colors={[shade(0.5), shade(0)]} style={styles.topShade} />
      <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.55), shade(0.88)]} locations={[0, 0.5, 1]} style={[styles.bottomShade, { height: bottom + 330 }]} />

      {/* Touches between the buttons go through to the photo. */}
      <View pointerEvents="box-none" style={[styles.over, { bottom: bottom + 14 }]}>
        <View pointerEvents="box-none" style={styles.row}>
          <View pointerEvents="none" style={styles.text}>
            <View style={styles.from}>
              <SourceBadge source={card?.source ?? 'pantry-pop'} inline />
              {credit ? (
                <Text style={[typography.callout, styles.credit]} numberOfLines={1}>
                  {credit}
                </Text>
              ) : null}
            </View>
            <Text style={[typography.title1, styles.white]} numberOfLines={3}>
              {recipe.title}
            </Text>
            {meta ? <Text style={[typography.callout, styles.white]}>{meta}</Text> : null}
          </View>
          <View pointerEvents="box-none" style={styles.rail}>
            <RailButton label={savedId ? 'Saved' : 'Save'} accessibilityLabel={savedId ? (card ? 'Saved. Open your copy' : 'Remove from favorites') : `Save ${recipe.title}`} on={!!savedId} onPress={onSave} testID={`reel-save-${index}`}>
              <HeartPop on={!!savedId}>
                <Icon name={savedId ? 'heartFill' : 'heart'} size={24} color={savedId ? roles.brand : roles.onBrand} />
              </HeartPop>
            </RailButton>
            <RailButton label="Plan" accessibilityLabel="Add to plan" onPress={() => void plan()} testID={`reel-plan-${index}`}>
              <Icon name="calendar" size={22} color={roles.onBrand} />
            </RailButton>
            <RailButton label="Share" accessibilityLabel={`Share ${recipe.title}`} onPress={() => void share()} testID={`reel-share-${index}`}>
              <Icon name="share" size={21} color={roles.onBrand} />
            </RailButton>
          </View>
        </View>
        <Button label="Cook this" onPress={cook} testID={`reel-cook-${index}`} />
      </View>
    </View>
  );
});

/** A white icon on a see-through dark circle, with its name under it (44pt and more to tap). */
function RailButton({ label, accessibilityLabel, on, onPress, children, testID }: { label: string; accessibilityLabel: string; on?: boolean; onPress: () => void; children: ReactNode; testID: string }) {
  return (
    <PressableScale onPress={onPress} haptic="tap" scaleTo={PRESS.small} accessibilityRole="button" accessibilityLabel={accessibilityLabel} aria-pressed={on} style={styles.railButton} testID={testID}>
      <View style={styles.railIcon}>{children}</View>
      <Text style={[typography.footnote, styles.white]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * The slow zoom and drift of a still photo, there and back, while `active`. It stops where it is when you
 * swipe on, so nothing jumps while the photo is still half on screen. Reduce Motion: a still photo.
 */
function KenBurns({ active, left, children }: { active: boolean; left: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!active || reduce) return;
    p.set(withRepeat(withTiming(1, { duration: kenBurns.ms, easing: kenBurns.easing }), -1, true));
    return () => cancelAnimation(p);
  }, [active, reduce, p]);
  const dir = left ? -1 : 1;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: `${dir * kenBurns.drift * p.get()}%` as const }, { scale: 1 + kenBurns.zoom * p.get() }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  reel: { width: '100%', overflow: 'hidden', backgroundColor: roles.ink },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 170 },
  bottomShade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  over: { position: 'absolute', left: 16, right: 16, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  text: { flex: 1, minWidth: 0, gap: 6 },
  from: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  credit: { color: roles.onBrand, flexShrink: 1 },
  white: { color: roles.onBrand },
  rail: { gap: 14, marginRight: -4 },
  railButton: { width: 60, alignItems: 'center', gap: 4 },
  railIcon: { width: 48, height: 48, borderRadius: radii.chip, backgroundColor: shade(0.45), alignItems: 'center', justifyContent: 'center' },
});
