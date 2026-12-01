/**
 * Recipe tiles for Explore and Cookbook (redesign 16, 18): the photo (radius 16, no box), a small
 * mono line ("@CREATOR", or the cuisine), the title (2 lines) and one meta line ("♡ 12.4K saves",
 * "45 min · Cooked 3×"). Imported recipes wear their source ("TIKTOK") on the photo.
 * `Masonry` lays tiles out in two columns of alternating tall and wide photos.
 */
import { Link, router } from 'expo-router';
import { Children, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { Recipe } from '../../data/mock';
import { useOpenDiscover, savesLabel } from '../DiscoverCard';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { noWidow } from '../../lib/text';
import { night, useTheme } from '../../theme';
import { Icon } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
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
        <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, fontSize: 15 }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

/** A recipe of the app or of yours. Tap opens it (iPhone: press and hold for the system preview). */
export function RecipeTile({ recipe, width, aspect = TALL, kicker, meta }: { recipe: Recipe; width: number; aspect?: number; kicker?: string; meta?: string }) {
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
          <Pressable accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <Link.AppleZoom>{photo}</Link.AppleZoom>
            <TileText kicker={kicker} title={recipe.title} meta={meta ?? `${recipe.minutes} min`} />
          </Pressable>
        </Link>
      ) : (
        <Pressable onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          {photo}
          <TileText kicker={kicker} title={recipe.title} meta={meta ?? `${recipe.minutes} min`} />
        </Pressable>
      )}
    </View>
  );
}

/** A recipe published to Explore: the creator, the title and how many saved it. */
export function DiscoverTile({ card, width, aspect = TALL }: { card: DiscoverCardData; width: number; aspect?: number }) {
  const open = useOpenDiscover();
  const recipe = { id: `discover-${card.id}`, title: card.title, image: card.imageUrl ? { uri: card.imageUrl } : null, ...(card.crop ? { photoCrop: card.crop } : {}), ingredients: [], steps: [] } as unknown as Recipe;
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        void open(card);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${card.title}, by ${card.creatorHandle}, ${savesLabel(card.saves)}`}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : 1 }]}
      testID={`discover-card-${card.id}`}
    >
      <PhotoFrame recipe={recipe} radius={16} style={{ width, aspectRatio: aspect }} />
      <TileText kicker={card.creatorHandle} title={card.title} meta={savesLabel(card.saves)} heart={card.saves > 0} />
    </Pressable>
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
  badge: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(14,13,12,0.7)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  masonry: { flexDirection: 'row', alignItems: 'flex-start' },
});


