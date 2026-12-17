/**
 * One recipe in Discover's feed: the photo with a very slow zoom (only while it's the one showing), and at the
 * bottom, right above the tab bar, who made it, the title and the time with a small "Cook this", next to
 * Save / Plan / Share. Photos only: a TikTok's video is never played or downloaded.
 */
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Recipe } from '../../data/mock';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { pushOnce } from '../../lib/pushOnce';
import { prefetchHero } from '../../lib/prefetch';
import { shareText } from '../../lib/shareText';
import { duration } from '../../lib/text';
import { useToggleFavorite } from '../../lib/useFavorite';
import { kenBurns, PRESS } from '../../motion';
import { useStoreGetter, useStoreSelector } from '../../state/store';
import { photoIcon, photoText, radii, roles, shade, typography } from '../../theme';
import { useDiscoverSave, useDiscoverSaved, useLoadDiscover } from '../DiscoverCard';
import { BigHeart, HeartPop } from '../Feel';
import { Icon } from '../Icon';
import { Text } from '../Text';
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
  // The big heart in the middle of the photo, once per double tap.
  const [hearts, setHearts] = useState(0);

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
  // One tap on the photo opens the recipe, two save it (never take it out). So one tap waits a moment for a second.
  const second = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(second.current);
      second.current = undefined;
    },
    [active],
  );
  const onPhoto = () => {
    if (second.current !== undefined) {
      clearTimeout(second.current);
      second.current = undefined;
      setHearts((n) => n + 1);
      if (saved) haptics.tap();
      else onSave();
      return;
    }
    second.current = setTimeout(() => {
      second.current = undefined;
      void open();
    }, DOUBLE_TAP_MS);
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
  // Who made it and where, when we know.
  const handle = card?.creatorHandle || recipe.creatorHandle || null;
  const source = card?.source ?? recipe.source;
  const from = handle && source ? SOURCES[source] : undefined;
  return (
    <View style={[styles.reel, { height }]} testID={`reel-${index}`}>
      <PressableScale
        onPress={onPhoto}
        onPressIn={() => prefetchHero(recipe)}
        haptic={null}
        scaleTo={PRESS.card}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={[recipe.title, meta, handle ? `by ${handle}` : null].filter(Boolean).join(', ')}
        accessibilityHint="Opens the recipe. Tap twice to save it. Swipe up for the next one"
        testID={`reel-photo-${index}`}
      >
        <ReelPhoto recipe={recipe} width={width} height={height} wrap={(photo) => <Zoom p={zoom}>{photo}</Zoom>} />
      </PressableScale>
      <LinearGradient pointerEvents="none" colors={[shade(0.45), shade(0)]} style={styles.topShade} />
      <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.5), shade(0.85)]} locations={[0, 0.55, 1]} style={styles.bottomShade} />

      {hearts > 0 && <BigHeart key={hearts} />}

      {/* Touches between the buttons go through to the photo. */}
      <View pointerEvents="box-none" style={styles.over}>
        <View pointerEvents="box-none" style={styles.words} testID={`reel-words-${index}`}>
          <View pointerEvents="none" style={{ gap: 5 }}>
            {handle ? (
              <View style={styles.from} testID="reel-creator">
                {from?.logo ? <FontAwesome6 name={from.logo} brand size={14} color={roles.onBrand} /> : from ? <Icon name="sourceWeb" size={14} color={roles.onBrand} weight="bold" /> : null}
                <Text style={[typography.callout, styles.credit]} numberOfLines={1}>
                  {from ? `${handle} · ${source === 'web' ? 'Website' : from.label}` : handle}
                </Text>
              </View>
            ) : null}
            <Text style={[typography.largeTitle, styles.white]} numberOfLines={3}>
              {recipe.title}
            </Text>
            {meta ? <Text style={[typography.callout, styles.white]}>{meta}</Text> : null}
          </View>
          <PressableScale onPress={cook} haptic="tap" accessibilityRole="button" accessibilityLabel={`Cook ${recipe.title}`} hitSlop={6} style={styles.cook} testID={`reel-cook-${index}`}>
            <Text style={[typography.cardTitle, { color: roles.ink }]} maxFontSizeMultiplier={1.3}>
              Cook this
            </Text>
          </PressableScale>
        </View>
        <View pointerEvents="box-none" style={styles.rail}>
          <RailButton label={saved ? 'Saved' : 'Save'} accessibilityLabel={saved ? 'Remove from your recipes' : `Save ${recipe.title}`} on={saved} onPress={onSave} haptic={null} testID={`reel-save-${index}`}>
            <HeartPop on={saved}>
              <Icon name={saved ? 'heartFill' : 'heart'} size={29} color={saved ? roles.brand : roles.onBrand} />
            </HeartPop>
          </RailButton>
          <RailButton label="Plan" accessibilityLabel="Add to plan" onPress={() => void plan()} testID={`reel-plan-${index}`}>
            <Icon name="calendar" size={27} color={roles.onBrand} />
          </RailButton>
          <RailButton label="Share" accessibilityLabel={`Share ${recipe.title}`} onPress={() => void share()} testID={`reel-share-${index}`}>
            <Icon name="share" size={26} color={roles.onBrand} />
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
      <Text style={[typography.footnote, styles.white]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Two taps on the photo within this time are a double tap. */
const DOUBLE_TAP_MS = 240;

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

const BLEED = `${(-kenBurns.zoom * 100) / 2}%` as const;
const styles = StyleSheet.create({
  reel: { width: '100%', overflow: 'hidden', backgroundColor: roles.ink },
  zoom: { position: 'absolute', top: BLEED, bottom: BLEED, left: BLEED, right: BLEED },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  bottomShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 320 },
  over: { position: 'absolute', left: 20, right: 10, bottom: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  words: { width: '75%', alignItems: 'flex-start', gap: 16 },
  from: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  credit: { color: roles.onBrand, ...photoText, flexShrink: 1 },
  white: { color: roles.onBrand, ...photoText },
  cook: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 22, borderRadius: radii.chip, backgroundColor: roles.surface },
  rail: { gap: 18 },
  railButton: { width: 56, alignItems: 'center', gap: 4 },
  railIcon: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
});
