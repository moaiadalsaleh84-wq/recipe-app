/**
 * Recipe tiles for Explore and Cookbook (redesign 16, 18): the photo (radius 16, no box), a small
 * mono line ("@CREATOR", or the cuisine), the title (2 lines) and one meta line ("♡ 12.4K saves",
 * "45 min · Cooked 3×"). Imported recipes wear their source ("TIKTOK") on the photo.
 * `Masonry` lays tiles out in two columns of alternating tall and wide photos.
 */
import { Link, router } from 'expo-router';
import { Children, useEffect, useRef, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useStoreSelector } from '../../state/store';
import { Platform, StyleSheet, View } from 'react-native';
import type { Recipe } from '../../data/mock';
import { useDiscoverSave, useOpenDiscover, savesLabel } from '../DiscoverCard';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { PRESS, springs } from '../../motion';
import { PressableScale } from '../PressableScale';
import { noWidow } from '../../lib/text';
import { night, shade, useTheme, typography, radii } from '../../theme';
import { Icon } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { Skeleton } from '../ui';
import { MonoLabel } from './index';

/** Tall and wide photo shapes (width / height), as in the mockup's two staggered columns. */
export const TALL = 0.96;
export const WIDE = 1.36;

const SOURCE: Record<string, string> = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', web: 'Web' };

function TileText({ kicker, title, meta, heart }: { kicker?: string; title: string; meta: string; heart?: boolean }) {
  const t = useTheme();
  return (
    <View style={styles.text}>
      {kicker ? (
        <MonoLabel numberOfLines={1} style={{ marginBottom: 4 }}>
          {kicker}
        </MonoLabel>
      ) : null}
      <Text style={[t.type.cardTitle, { color: t.colors.label }]} numberOfLines={2}>
        {noWidow(title)}
      </Text>
      <View style={styles.meta}>
        {heart && <Icon name="heart" size={14} color={t.colors.secondaryLabel} />}
        <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, ...typography.callout }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

/**
 * A small heart on a photo's corner (Explore): an outline that fills pink when it's a favorite.
 * Tapping it pops (a quick springy scale) with a light haptic. Reduce Motion: no pop.
 */
export function HeartButton({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on && !reduceMotion) scale.set(withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, springs.pop)));
  }, [on, reduceMotion, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={PRESS.small}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={on}
      hitSlop={8}
      style={styles.heart}
      testID="tile-heart"
    >
      <Animated.View style={pop}>
        <Icon name={on ? 'heartFill' : 'heart'} size={17} color={on ? night.pink : night.text} />
      </Animated.View>
    </PressableScale>
  );
}

/** The favorite heart for an app recipe (only this heart re-renders when it changes). */
function FavoriteHeart({ recipe }: { recipe: Recipe }) {
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const toggle = useStoreSelector((s) => s.toggleFavorite);
  return <HeartButton on={fav} onPress={() => toggle(recipe.id)} label={fav ? `Remove ${recipe.title} from favorites` : `Save ${recipe.title} to favorites`} />;
}

/** A recipe of the app or of yours. Tap opens it (iPhone: press and hold for the system preview). `heart`: a favorite heart on the photo (Explore). */
export function RecipeTile({ recipe, width, aspect = TALL, kicker, meta, heart = false }: { recipe: Recipe; width: number; aspect?: number; kicker?: string; meta?: string; heart?: boolean }) {
  const source = recipe.source && recipe.source !== 'pantry-pop' ? SOURCE[recipe.source] : undefined;
  const photo = (
    <PhotoFrame recipe={recipe} radius={16} style={{ width, aspectRatio: aspect }}>
      {source && (
        <View style={styles.badge} accessibilityElementsHidden>
          <MonoLabel color={night.text}>{source}</MonoLabel>
        </View>
      )}
    </PhotoFrame>
  );
  const label = `${recipe.title}, ${meta ?? `${recipe.minutes} minutes`}`;
  return (
    <View style={{ width }} testID={`tile-${recipe.id}`}>
      {Platform.OS === 'ios' ? (
        <Link href={{ pathname: '/recipe/[id]', params: { id: recipe.id } }} asChild>
          <PressableScale accessibilityRole="button" accessibilityLabel={label}>
            <Link.AppleZoom>{photo}</Link.AppleZoom>
            <TileText kicker={kicker} title={recipe.title} meta={meta ?? `${recipe.minutes} min`} />
          </PressableScale>
        </Link>
      ) : (
        <PressableScale onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} accessibilityRole="button" accessibilityLabel={label}>
          {photo}
          <TileText kicker={kicker} title={recipe.title} meta={meta ?? `${recipe.minutes} min`} />
        </PressableScale>
      )}
      {/* Beside the card's button, not inside it (a button in a button confuses screen readers). */}
      {heart && (
        <View style={styles.heartSpot}>
          <FavoriteHeart recipe={recipe} />
        </View>
      )}
    </View>
  );
}

/** A recipe published to Explore: the creator, the title and how many saved it. */
export function DiscoverTile({ card, width, aspect = TALL }: { card: DiscoverCardData; width: number; aspect?: number }) {
  const open = useOpenDiscover();
  const { save, saved } = useDiscoverSave();
  const mine = saved(card.sourceUrl);
  const recipe = { id: `discover-${card.id}`, title: card.title, image: card.imageUrl ? { uri: card.imageUrl } : null, ...(card.crop ? { photoCrop: card.crop } : {}), ingredients: [], steps: [] } as unknown as Recipe;
  return (
    <View style={{ width }} testID={`discover-card-${card.id}`}>
      <PressableScale
        onPress={() => void open(card)}
        accessibilityRole="button"
        accessibilityLabel={`${card.title}, by ${card.creatorHandle}, ${savesLabel(card.saves)}`}
      >
        <PhotoFrame recipe={recipe} radius={16} style={{ width, aspectRatio: aspect }} />
        {/* Every card: time · level (like the app's recipes); older servers without the time: saves. */}
        <TileText kicker={card.creatorHandle} title={card.title} meta={card.minutes ? `${card.minutes} min · ${card.difficulty ?? 'Easy'}` : savesLabel(card.saves)} heart={!card.minutes && card.saves > 0} />
      </PressableScale>
      {/* The heart saves a copy to your recipes (it's then in your Cookbook). */}
      <View style={styles.heartSpot}>
        <HeartButton on={!!mine} onPress={() => (mine ? router.push({ pathname: '/recipe/[id]', params: { id: mine.id } }) : void save(card.id, card.sourceUrl))} label={mine ? `Saved. Open ${card.title}` : `Save ${card.title} to your recipes`} />
      </View>
    </View>
  );
}

/**
 * A tile that's still on its way (loading from the server, or an import running in the
 * background): a shimmering photo and two text lines in the tile's shape. `label` replaces the
 * first line ("IMPORTING…").
 */
export function SkeletonTile({ width, aspect = TALL, label }: { width: number; aspect?: number; label?: string }) {
  return (
    <View style={{ width }} accessible accessibilityLabel={label ? label.toLowerCase() : 'Loading'} testID="skeleton-tile">
      <Skeleton style={{ width, aspectRatio: aspect, borderRadius: radii.card }} />
      <View style={styles.text}>
        {label ? <MonoLabel color={night.pink}>{label}</MonoLabel> : <Skeleton style={{ width: width * 0.4, height: 10, borderRadius: radii.chip }} />}
        <Skeleton style={{ width: width * 0.85, height: 16, borderRadius: radii.small, marginTop: 8 }} />
        <Skeleton style={{ width: width * 0.55, height: 12, borderRadius: radii.chip, marginTop: 8 }} />
      </View>
    </View>
  );
}

/**
 * Two columns of tiles, filled left, right, left…, with tall and wide photos alternating (left
 * starts tall, right starts wide). Pass a render function that gets each item's width and shape.
 */
export function Masonry<T>({ items, width, gap = 12, render }: { items: T[]; width: number; gap?: number; render: (item: T, width: number, aspect: number) => ReactNode }) {
  const col = Math.floor((width - gap) / 2);
  const columns: [ReactNode[], ReactNode[]] = [[], []];
  items.forEach((item, i) => {
    const c = i % 2;
    const k = columns[c].length;
    const aspect = (k + c) % 2 === 0 ? TALL : WIDE;
    columns[c].push(render(item, col, aspect));
  });
  return (
    <View style={[styles.masonry, { gap }]}>
      {columns.map((list, c) => (
        <View key={c} style={{ width: col, gap: 18 }}>
          {Children.toArray(list)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { paddingTop: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  badge: { position: 'absolute', top: 10, left: 10, backgroundColor: shade(0.7), borderRadius: radii.thumbnail, paddingHorizontal: 10, paddingVertical: 5 },
  masonry: { flexDirection: 'row', alignItems: 'flex-start' },
  heartSpot: { position: 'absolute', top: 8, right: 8 },
  heart: { width: 32, height: 32, borderRadius: radii.chip, backgroundColor: shade(0.6), alignItems: 'center', justifyContent: 'center' },
});


