/**
 * The one recipe card (Recipes, "More like this"): the photo (expo-image with its blurhash,
 * a 200 ms fade, radius 24, 3:4 in grids), the source in a frosted badge on the photo ("TikTok"),
 * the title (headline, 2 lines) and one meta line ("17 min · Easy", footnote inkSoft). No box around it.
 * Some have a small heart for favorites (no circle). Press and hold works too. The creator's name is on the recipe page.
 */
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { BlurView } from 'expo-blur';
import { memo, useRef, useState, Children, type ComponentRef, type ReactElement, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig, useReducedMotion } from 'react-native-reanimated';
import { balanceColumns } from '../../lib/columns';
import type { Recipe } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { duration, shortName } from '../../lib/text';
import { useToggleFavorite } from '../../lib/useFavorite';
import { useRemoveRecipe } from '../../lib/useRemoveRecipe';
import { fadeInReduced, leave, listLayout, PRESS } from '../../motion';
import { prefetchHero } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { useStore, useStoreSelector } from '../../state/store';
import { useToast } from './Toast';
import { radii, roles, shade, typography } from '../../theme';
import { HeartPop } from '../Feel';
import { Icon, type IconName } from '../Icon';
import { Menu } from '../Menu';
import { MonoLabel } from '../night';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { Skeleton } from './index';
import { PressableScale } from './PressableScale';

/** Photo shapes (width / height): 3:4 in grids, 16:10 for a hero. */
export const GRID_ASPECT = 3 / 4;
export const HERO_ASPECT = 16 / 10;

/** The one meta line under a card's title: "75 min · Easy". */
export const cardMeta = (r: Pick<Recipe, 'minutes' | 'difficulty'>) => `${duration(r.minutes)} · ${r.difficulty}`;

/** The source's logo: the real brand mark (FontAwesome brands) for the apps, a globe for websites. */
export const SOURCES: Record<string, { label: string; logo?: 'tiktok' | 'instagram' | 'youtube'; icon?: IconName }> = {
  tiktok: { label: 'TikTok', logo: 'tiktok' },
  instagram: { label: 'Instagram', logo: 'instagram' },
  youtube: { label: 'YouTube', logo: 'youtube' },
  web: { label: 'Web', icon: 'sourceWeb' },
};

/** Where an imported recipe came from, frosted on the photo's corner: an icon and the name. */
export function SourceBadge({ source }: { source?: string | null }) {
  const s = source ? SOURCES[source] : undefined;
  if (!s) return null;
  return (
    <View style={styles.badge} accessible accessibilityLabel={`From ${s.label}`} testID="source-badge">
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: shade(0.25) }]} />
      {s.logo ? <FontAwesome6 name={s.logo} brand size={12} color={roles.onBrand} /> : <Icon name={s.icon!} size={12} color={roles.onBrand} weight="bold" />}
      <Text style={[typography.footnote, { color: roles.onBrand }]}>{s.label}</Text>
    </View>
  );
}

/**
 * The small heart on a card's photo: just the icon, white over a see-through dark fill with a soft
 * shadow, so it shows on any photo. Saved: filled orange, with a pop (1 → 1.25 → 1) and a burst of 6 dots. Reduce Motion: neither.
 */
const HEART = 22;

export function HeartButton({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} haptic={null} accessibilityRole="button" accessibilityLabel={label} aria-pressed={on} style={styles.heart} testID="tile-heart">
      <HeartPop on={on}>
        <View style={styles.heartIcon}>
          <Icon name="heartFill" size={HEART} color={on ? roles.danger : shade(0.35)} style={styles.heartFill} />
          <Icon name="heart" size={HEART} color={roles.onBrand} />
        </View>
      </HeartPop>
    </PressableScale>
  );
}

/**
 * One card style everywhere: the photo, the title (2 full lines), then one grey meta line
 * ("45 min · Easy").
 */
function CardText({ title, meta }: { title: string; meta: string }) {
  return (
    <View style={styles.text}>
      {/* No glued last words here: that pushed titles to a 3rd line and cut them ("…Cheese Na…"). */}
      <Text style={[typography.headline, { color: roles.ink }]} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.meta}>
        <Text style={[typography.footnote, { color: roles.ink2 }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

/** The favorite heart for an app recipe (only this heart re-renders when it changes). */
function FavoriteHeart({ recipe }: { recipe: Recipe }) {
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const toggleFavorite = useToggleFavorite();
  const toggle = () => toggleFavorite(recipe.id);
  return <HeartButton on={fav} onPress={toggle} label={fav ? `Remove ${recipe.title} from favorites` : `Save ${recipe.title} to favorites`} />;
}

/**
 * The card's press-and-hold menu: cook it, put it on a day of the plan, favorite it. It's the app's
 * own menu, next to the card: the phone's one lifted a copy of the card over itself, with a ghost of the title.
 */
export function CardMenu({ recipe, at, onClose, bookId }: { recipe: Recipe; at: { x: number; y: number } | null; onClose: () => void; /** Held inside this cookbook: adds "Remove from this cookbook". */ bookId?: string }) {
  const { cookbooks, toggleInCookbook } = useStore();
  const toast = useToast();
  const remove = useRemoveRecipe();
  const book = bookId ? cookbooks.find((c) => c.id === bookId && c.recipeIds.includes(recipe.id)) : undefined;
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const toggleFavorite = useToggleFavorite();
  const pick = (run: () => void) => () => {
    onClose();
    run();
  };
  return (
    <Menu
      visible={!!at}
      at={at}
      onClose={onClose}
      label={recipe.title}
      rows={[
        { label: 'Cook', icon: 'pot', onPress: pick(() => pushOnce({ pathname: '/cook/[id]', params: { id: recipe.id } })) },
        { label: 'Add to plan', icon: 'calendar', onPress: pick(() => pushOnce({ pathname: '/plan-picker', params: { recipe: recipe.id } })) },
        { label: fav ? 'Remove from favorites' : 'Favorite', icon: fav ? 'heartFill' : 'heart', onPress: pick(() => toggleFavorite(recipe.id)) },
        ...(book ? [{ label: 'Remove from this cookbook', hint: 'Stays in your recipes', icon: 'close' as const, onPress: pick(() => { toggleInCookbook(book.id, recipe.id); toast({ message: `Removed from ${shortName(book.name, 16)}`, icon: 'book', tone: 'info' }); }) }] : []),
        recipe.custom
          ? { label: 'Delete recipe', hint: 'Removes it from plans, List and cookbooks', icon: 'trash', danger: true, onPress: pick(() => pushOnce({ pathname: '/delete-recipe', params: { id: recipe.id } })) }
          : { label: 'Hide from my recipes', icon: 'close', onPress: pick(() => remove(recipe)) },
      ]}
    />
  );
}

/** A recipe of the app or of yours. Tap opens its page (a plain push); press and hold shows Cook, Add to plan and Favorite. */
export const RecipeCard = memo(function RecipeCard({ recipe, width, aspect = GRID_ASPECT, meta, heart = true }: { recipe: Recipe; width: number; aspect?: number; meta?: string; heart?: boolean }) {
  const card = useRef<ComponentRef<typeof View>>(null);
  // Where the menu opens. `held` keeps it around once used, so it can also close nicely.
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [held, setHeld] = useState(false);
  const hold = () => {
    haptics.press('medium');
    card.current?.measureInWindow((x, y) => {
      setHeld(true);
      setMenu({ x: x + 12, y: y + 12 });
    });
  };
  const line = meta ?? cardMeta(recipe);
  return (
    <View ref={card} collapsable={false} style={{ width }} testID={`tile-${recipe.id}`}>
      <PressableScale scaleTo={PRESS.card} onPressIn={() => prefetchHero(recipe)} onPress={() => pushOnce({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={hold} accessibilityActions={[{ name: 'longpress', label: 'More' }]} onAccessibilityAction={hold} accessibilityRole="button" accessibilityLabel={`${recipe.title}, ${line}`} accessibilityHint="Opens the recipe. Press and hold for more">
        <PhotoFrame recipe={recipe} radius={radii.card} style={{ width, aspectRatio: aspect }}>
          {recipe.source && recipe.source !== 'pantry-pop' ? <SourceBadge source={recipe.source} /> : null}
        </PhotoFrame>
        <CardText title={recipe.title} meta={line} />
      </PressableScale>
      {/* Beside the card's button, not inside it (a button in a button confuses screen readers). */}
      {heart && (
        <View style={styles.heartSpot}>
          <FavoriteHeart recipe={recipe} />
        </View>
      )}
      {held && <CardMenu recipe={recipe} at={menu} onClose={() => setMenu(null)} />}
    </View>
  );
});

/**
 * A card that's still on its way (loading, or an import running in the background): a shimmering
 * photo and two text lines in the card's shape. `label` replaces the first line ("IMPORTING…").
 */
export function RecipeCardSkeleton({ width, aspect = GRID_ASPECT, label }: { width: number; aspect?: number; label?: string }) {
  return (
    <View style={{ width }} accessible accessibilityLabel={label ? label.toLowerCase() : 'Loading'} testID="skeleton-tile">
      <Skeleton style={{ width, aspectRatio: aspect, borderRadius: radii.card }} />
      <View style={styles.text}>
        {label ? <MonoLabel>{label}</MonoLabel> : <Skeleton style={{ width: width * 0.4, height: 10, borderRadius: radii.full }} />}
        <Skeleton style={{ width: width * 0.85, height: 16, borderRadius: radii.small, marginTop: 8 }} />
        <Skeleton style={{ width: width * 0.55, height: 12, borderRadius: radii.full, marginTop: 8 }} />
      </View>
    </View>
  );
}

/** Roughly one title letter's width (17pt semibold): enough to tell one line from two. */
const LETTER = 9;
const TITLE_LINE = 22;
const ROW_GAP = 20;

/**
 * Two columns of cards; each next card goes in the shorter one. Pass a render function that gets each
 * card's width and shape, and `title` so a one-line title counts as a shorter card.
 */
export function CardGrid<T>({ items, width, gap = 12, title, render }: { items: T[]; width: number; gap?: number; title?: (item: T) => string; render: (item: T, width: number, aspect: number) => ReactNode }) {
  const col = Math.floor((width - gap) / 2);
  const lines = (item: T) => (title && title(item).length * LETTER <= col ? 1 : 2);
  const columns = balanceColumns(items, (item) => col / GRID_ASPECT + lines(item) * TITLE_LINE + ROW_GAP);
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
    <View style={[styles.grid, { gap }]}>
      {columns.map((list, c) => (
        <View key={c} style={{ width: col, gap: ROW_GAP }}>
          {Children.toArray(list.map((item) => render(item, col, GRID_ASPECT))).map((card, i) => (
            <GridItem key={(card as ReactElement).key ?? i}>{card}</GridItem>
          ))}
        </View>
      ))}
    </View>
    </LayoutAnimationConfig>
  );
}

/**
 * A card in a grid that can be filtered or searched: new ones fade in, old ones fade out and the rest
 * slide to their new places. Put the grid in <LayoutAnimationConfig skipEntering skipExiting>, so
 * opening or leaving the screen doesn't play it.
 */
export function GridItem({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View entering={reduce ? fadeInReduced() : FadeIn.duration(220)} exiting={leave(reduce)} layout={listLayout(reduce)}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: { paddingTop: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  badge: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 26, borderRadius: radii.full, overflow: 'hidden' },
  grid: { flexDirection: 'row', alignItems: 'flex-start' },
  heartSpot: { position: 'absolute', top: 2, right: 2 },
  // 22pt to look at, 44pt to tap.
  heart: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heartIcon: { width: HEART, height: HEART, ...(Platform.OS === 'web' ? ({ filter: `drop-shadow(0 1px 3px ${shade(0.45)})` } as object) : { shadowColor: roles.ink, shadowOpacity: 0.45, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }) },
  heartFill: { position: 'absolute', top: 0, left: 0 },
});
