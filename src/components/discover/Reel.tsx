/**
 * One recipe in Discover's feed: the photo with a very slow zoom (only while it's the one showing), and at the
 * bottom, right above the tab bar, who made it, the title and the time with a small "Cook this", next to
 * Save / Plan / Share. Photos only: a TikTok's video is never played or downloaded.
 */
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { LinearGradient } from 'expo-linear-gradient';
import { savedTimes } from '../../lib/socialProof';
import { memo, useEffect, useState, type ReactNode } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Recipe } from '../../data/mock';
import { coverTextOf } from '../../data/coverText';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { pushOnce } from '../../lib/pushOnce';
import { prefetchHero } from '../../lib/prefetch';
import { shareText } from '../../lib/shareText';
import { duration } from '../../lib/text';
import { useToggleFavorite } from '../../lib/useFavorite';
import { kenBurns, PRESS } from '../../motion';
import { useStoreGetter, useStoreSelector } from '../../state/store';
import { photoIcon, photoText, roles, shade, typography } from '../../theme';
import { useDiscoverSave, useDiscoverSaved, useLoadDiscover } from '../DiscoverCard';
import { HeartPop } from '../Feel';
import { Icon } from '../Icon';
import { Text } from '../Text';
import { Button } from '../ui/Button';
import { PressableScale } from '../ui/PressableScale';
import { cardMeta, SOURCES, useAddToPlan } from '../ui/RecipeCard';
import { useToast } from '../ui/Toast';
import { ReelPhoto } from './ReelPhoto';

/** A recipe in the feed: one of the app's, or one a creator made (`card`, fetched in full when needed). */
export type ReelItem = { key: string; recipe: Recipe; card?: DiscoverCardData };

export const ownReel = (recipe: Recipe): ReelItem => ({ key: recipe.id, recipe });
export const creatorReel = (card: DiscoverCardData): ReelItem => ({
  key: `discover-${card.id}`,
  card,
  // The whole tall photo fills the screen (the owner's 4:3 crop is for cards).
  recipe: { id: `discover-${card.id}`, title: card.title, image: card.imageUrl ? { uri: card.imageUrl } : null, ingredients: [], steps: [] } as unknown as Recipe,
});

type Props = { item: ReelItem; index: number; /** On screen right now: its photo moves. */ active: boolean; width: number; height: number };

export const Reel = memo(function Reel({ item, index, active, width, height }: Props) {
  const { recipe, card } = item;
  const getStore = useStoreGetter();
  const toast = useToast();
  const { save, toggle } = useDiscoverSave();
  const load = useLoadDiscover();
  const addToPlan = useAddToPlan();
  const toggleFavorite = useToggleFavorite();
  // A creator's recipe: in your recipes or not. The app's own: in your favorites or not.
  const mine = useDiscoverSaved(card?.id, card?.sourceUrl);
  const favorite = useStoreSelector((s) => !card && s.favorites.includes(recipe.id));
  const saved = card ? mine : favorite;
  const [busy, setBusy] = useState(false);
  const zoom = useKenBurns(active);
  // Where the words start, so a name burned into the photo can be kept clear of them.
  const [words, setWords] = useState(0);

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
      if (id) pushOnce({ pathname: '/recipe/[id]', params: { id } });
    });
  const cook = () =>
    once(async () => {
      const id = await ready();
      if (!id) return;
      const { getRecipe, profile } = getStore();
      const servings = profile.household ?? getRecipe(id)?.servings;
      pushOnce({ pathname: '/cook/[id]', params: { id, ...(servings ? { servings: String(servings) } : {}) } });
    });
  // On or off with the tap. Off never deletes anything, so nothing asks first.
  const onSave = () => (card ? toggle(card.id, card.sourceUrl) : toggleFavorite(recipe.id));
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
  // Who made it and where, when we know.
  const handle = card?.creatorHandle || recipe.creatorHandle || null;
  const source = card?.source ?? recipe.source;
  const from = handle && source ? SOURCES[source] : undefined;
  return (
    <View style={[styles.reel, { height }]} testID={`reel-${index}`}>
      <PressableScale
        onPress={open}
        onPressIn={() => prefetchHero(recipe)}
        haptic={null}
        scaleTo={PRESS.card}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={[recipe.title, meta, handle ? `by ${handle}` : null].filter(Boolean).join(', ')}
        accessibilityHint="Opens the recipe. Swipe up for the next one"
        testID={`reel-photo-${index}`}
      >
        <ReelPhoto recipe={recipe} width={width} height={height} text={card ? coverTextOf(card) : undefined} clear={words ? height - BOTTOM - words - 16 : undefined} wrap={(photo) => <Zoom p={zoom}>{photo}</Zoom>} />
      </PressableScale>
      <LinearGradient pointerEvents="none" colors={[shade(0.45), shade(0)]} style={styles.topShade} />
      <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.75)]} style={styles.bottomShade} />

      {/* Touches between the buttons go through to the photo. */}
      <View pointerEvents="box-none" style={styles.over}>
        <View pointerEvents="box-none" style={styles.words} onLayout={(e) => setWords(Math.round(e.nativeEvent.layout.height))} testID={`reel-words-${index}`}>
          <View pointerEvents="none" style={{ gap: 4 }}>
            {handle ? (
              <View style={styles.from} testID="reel-creator">
                {from?.logo ? <FontAwesome6 name={from.logo} brand size={14} color={roles.onBrand} /> : from ? <Icon name="sourceWeb" size={14} color={roles.onBrand} weight="bold" /> : null}
                <Text style={[typography.footnote, styles.credit]} numberOfLines={1}>
                  {[handle, savedTimes(card?.saves ?? recipe.discover?.saves)].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : null}
            <Text style={[typography.reel, styles.white]} numberOfLines={3}>
              {recipe.title}
            </Text>
            {meta ? <Text style={[typography.footnote, styles.white]}>{meta}</Text> : null}
          </View>
          <Button kind="secondary" size="small" label="Cook this" haptic="medium" accessibilityLabel={`Cook ${recipe.title}`} onPress={cook} hitSlop={6} testID={`reel-cook-${index}`} />
        </View>
        <View pointerEvents="box-none" style={styles.rail}>
          <RailButton label={saved ? 'Saved' : 'Save'} accessibilityLabel={saved ? 'Remove from your recipes' : `Save ${recipe.title}`} on={saved} onPress={onSave} haptic={null} testID={`reel-save-${index}`}>
            <HeartPop on={saved}>
              <Icon name={saved ? 'heartFill' : 'heart'} size={28} color={saved ? roles.brand : roles.onBrand} />
            </HeartPop>
          </RailButton>
          <RailButton label="Plan" accessibilityLabel="Add to plan" onPress={() => void plan()} testID={`reel-plan-${index}`}>
            <Icon name="calendar" size={28} color={roles.onBrand} />
          </RailButton>
          <RailButton label="Share" accessibilityLabel={`Share ${recipe.title}`} onPress={() => void share()} testID={`reel-share-${index}`}>
            <Icon name="share" size={28} color={roles.onBrand} />
          </RailButton>
        </View>
      </View>
    </View>
  );
});

/** A white icon with its name under it; a soft shadow keeps it visible on bright photos (44pt and more to tap). */
function RailButton({ label, accessibilityLabel, on, haptic = 'tap', onPress, children, testID }: { label: string; accessibilityLabel: string; on?: boolean; haptic?: 'tap' | null; onPress: () => void; children: ReactNode; testID: string }) {
  return (
    <PressableScale onPress={onPress} haptic={haptic} accessibilityRole="button" accessibilityLabel={accessibilityLabel} aria-pressed={on} style={styles.railButton} testID={testID}>
      <View style={[styles.railIcon, photoIcon]}>{children}</View>
      <Text style={[typography.caption, styles.white]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * The slow zoom of a still photo, there and back, while `active`. It stops where it is when you swipe on, so
 * nothing jumps while the photo is still half on screen. Reduce Motion: a still photo.
 */
function useKenBurns(active: boolean) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!active || reduce) return;
    p.set(withRepeat(withTiming(1, { duration: kenBurns.ms, easing: kenBurns.easing }), -1, true));
    return () => cancelAnimation(p);
  }, [active, reduce, p]);
  return p;
}

/** Drawn at its closest size and scaled DOWN from there, so zooming in never softens it. */
const CLOSEST = 1 + kenBurns.zoom;
function Zoom({ p, children }: { p: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scale: (1 + kenBurns.zoom * p.get()) / CLOSEST }] }));
  return <Animated.View style={[styles.zoom, style]}>{children}</Animated.View>;
}

/** Between the words and the tab bar. */
const BOTTOM = 16;
const BLEED = `${(-kenBurns.zoom * 100) / 2}%` as const;
const styles = StyleSheet.create({
  reel: { width: '100%', overflow: 'hidden', backgroundColor: roles.night },
  zoom: { position: 'absolute', top: BLEED, bottom: BLEED, left: BLEED, right: BLEED },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  bottomShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%' },
  over: { position: 'absolute', left: 20, right: 10, bottom: BOTTOM, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  words: { width: '72%', alignItems: 'flex-start', gap: 16 },
  from: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  credit: { color: roles.onBrand, opacity: 0.8, ...photoText, flexShrink: 1 },
  white: { color: roles.onBrand, ...photoText },
  rail: { gap: 20 },
  railButton: { width: 56, alignItems: 'center', gap: 4 },
  railIcon: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
});
