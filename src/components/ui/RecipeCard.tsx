/**
 * The one recipe card (Discover, Your recipes on Home, "More like this"): the photo (expo-image with its blurhash,
 * a 200 ms fade, radius 20, 4:5 in grids), the source in a frosted badge on the photo ("TikTok"),
 * the title (15pt, 2 lines) and one meta line ("17 min · Easy", footnote inkSoft). No box around it.
 * Discover's cards have a small heart to save with (no circle); your own recipes have none. Press and
 * hold works too. The creator's name is on the recipe page.
 */
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { BlurView } from 'expo-blur';
import { Link, router } from 'expo-router';
import { Children, type ReactElement, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig, useReducedMotion } from 'react-native-reanimated';
import { balanceColumns } from '../../lib/columns';
import type { Recipe } from '../../data/mock';
import type { DiscoverCardData } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { duration } from '../../lib/text';
import { todayIndex } from '../../lib/tonightPick';
import { weekDaysFor } from '../../lib/week';
import { fadeInReduced, leave, listLayout, PRESS } from '../../motion';
import { useStoreGetter, useStoreSelector } from '../../state/store';
import { radii, roles, shade, typography } from '../../theme';
import { useDiscoverSave, useOpenDiscover, savesLabel } from '../DiscoverCard';
import { HeartPop } from '../Feel';
import { Icon, type IconName } from '../Icon';
import { MonoLabel } from '../night';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { useToast } from './Toast';
import { Skeleton } from './index';
import { PressableScale } from './PressableScale';

/** Photo shapes (width / height): 4:5 in grids, 16:10 for a hero. */
export const GRID_ASPECT = 4 / 5;
export const HERO_ASPECT = 16 / 10;

/** The one meta line under a card's title: "75 min · Easy". */
export const cardMeta = (r: Pick<Recipe, 'minutes' | 'difficulty'>) => `${duration(r.minutes)} · ${r.difficulty}`;

/** The source's logo: the real brand mark (FontAwesome brands) for the apps, a globe for websites. */
const SOURCES: Record<string, { label: string; logo?: 'tiktok' | 'instagram' | 'youtube'; icon?: IconName }> = {
  tiktok: { label: 'TikTok', logo: 'tiktok' },
  instagram: { label: 'Instagram', logo: 'instagram' },
  youtube: { label: 'YouTube', logo: 'youtube' },
  web: { label: 'Web', icon: 'sourceWeb' },
  'pantry-pop': { label: 'Pantry Pop', icon: 'fork' },
};

/** Where an imported recipe came from, frosted on the photo's corner: an icon and the name. */
export function SourceBadge({ source, inline = false }: { source?: string | null; /** In a row with other text, instead of in the photo's corner. */ inline?: boolean }) {
  const s = source ? SOURCES[source] : undefined;
  if (!s) return null;
  return (
    <View style={[styles.badge, inline && styles.badgeInline]} accessible accessibilityLabel={`From ${s.label}`} testID="source-badge">
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: shade(0.25) }]} />
      {s.logo ? <FontAwesome6 name={s.logo} brand size={12} color={roles.onBrand} /> : <Icon name={s.icon!} size={12} color={roles.onBrand} weight="bold" />}
      <Text style={[typography.footnote, { color: roles.onBrand }]}>{s.label}</Text>
    </View>
  );
}

/**
 * The small heart on a Discover photo: just the icon, white over a see-through dark fill with a soft
 * shadow, so it shows on any photo. Saved: filled orange, with a pop (1 → 1.3 → 1) and a burst of 6 dots. Reduce Motion: neither.
 */
const HEART = 22;

export function HeartButton({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} haptic="tap" scaleTo={PRESS.small} accessibilityRole="button" accessibilityLabel={label} aria-pressed={on} style={styles.heart} testID="tile-heart">
      <HeartPop on={on}>
        <View style={styles.heartIcon}>
          <Icon name="heartFill" size={HEART} color={on ? roles.brand : shade(0.35)} style={styles.heartFill} />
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
function CardText({ title, meta, heart }: { title: string; meta: string; heart?: boolean }) {
  return (
    <View style={styles.text}>
      {/* No glued last words here: that pushed titles to a 3rd line and cut them ("…Cheese Na…"). */}
      <Text style={[typography.cardTitle, { color: roles.ink }]} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.meta}>
        {heart && <Icon name="heart" size={13} color={roles.inkSoft} />}
        <Text style={[typography.footnote, { color: roles.inkSoft }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

/** The favorite heart for an app recipe (only this heart re-renders when it changes). */
function FavoriteHeart({ recipe }: { recipe: Recipe }) {
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const getStore = useStoreGetter();
  const toggle = () => {
    if (getStore().toggleFavorite(recipe.id)) haptics.success();
  };
  return <HeartButton on={fav} onPress={toggle} label={fav ? `Remove ${recipe.title} from favorites` : `Save ${recipe.title} to favorites`} />;
}

/** Puts a recipe on the plan: the next free dinner this week (today if there is none), with Undo. */
export function useAddToPlan() {
  const getStore = useStoreGetter();
  const toast = useToast();
  return (recipeId: string) => {
    const { plan, setMeal } = getStore();
    const today = todayIndex();
    const day = [0, 1, 2, 3, 4, 5, 6].find((d) => d >= today && !plan[d]?.Dinner) ?? today;
    const before = plan[day]?.Dinner ?? null;
    setMeal(day, 'Dinner', recipeId);
    haptics.success();
    toast({ message: `Added to ${day === today ? 'tonight' : weekDaysFor()[day].long}`, icon: 'calendar', action: { label: 'Undo', onPress: () => setMeal(day, 'Dinner', before) } });
  };
}

/** The card's press-and-hold menu (iPhone): cook it, put it on the plan (the next free dinner), favorite it. */
function useCardActions(recipe: Recipe) {
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const getStore = useStoreGetter();
  const addToPlan = useAddToPlan();
  return {
    fav,
    cook: () => router.push({ pathname: '/cook/[id]', params: { id: recipe.id } }),
    addToPlan: () => addToPlan(recipe.id),
    favorite: () => {
      getStore().toggleFavorite(recipe.id);
      haptics.tap();
    },
  };
}

/**
 * A recipe of the app or of yours. Tap opens it; on iPhone the photo zooms into the recipe page and
 * press-and-hold shows Cook, Add to plan and Favorite. Elsewhere press-and-hold saves it to Favorites.
 */
export function RecipeCard({ recipe, width, aspect = GRID_ASPECT, meta, heart = true }: { recipe: Recipe; width: number; aspect?: number; meta?: string; heart?: boolean }) {
  const actions = useCardActions(recipe);
  const photo = (
    <PhotoFrame recipe={recipe} radius={radii.card} style={{ width, aspectRatio: aspect }}>
      {recipe.source && recipe.source !== 'pantry-pop' ? <SourceBadge source={recipe.source} /> : null}
    </PhotoFrame>
  );
  const line = meta ?? cardMeta(recipe);
  const label = `${recipe.title}, ${line}`;
  return (
    <View style={{ width }} testID={`tile-${recipe.id}`}>
      {Platform.OS === 'ios' ? (
        <Link href={{ pathname: '/recipe/[id]', params: { id: recipe.id } }} asChild>
          <Link.Trigger>
            <PressableScale accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens the recipe. Press and hold for more">
              <Link.AppleZoom>{photo}</Link.AppleZoom>
              <CardText title={recipe.title} meta={line} />
            </PressableScale>
          </Link.Trigger>
          <Link.Menu>
            <Link.MenuAction icon="frying.pan" onPress={actions.cook}>
              Cook
            </Link.MenuAction>
            <Link.MenuAction icon="calendar.badge.plus" onPress={actions.addToPlan}>
              Add to plan
            </Link.MenuAction>
            <Link.MenuAction icon={actions.fav ? 'heart.slash' : 'heart'} onPress={actions.favorite}>
              {actions.fav ? 'Remove from Favorites' : 'Favorite'}
            </Link.MenuAction>
          </Link.Menu>
        </Link>
      ) : (
        <PressableScale onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} onLongPress={actions.favorite} {...saveAction(actions.fav ? 'Remove from favorites' : 'Save to favorites', actions.favorite)} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens the recipe. Press and hold to save it">
          {photo}
          <CardText title={recipe.title} meta={line} />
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

/** Saving without a press-and-hold, for VoiceOver and TalkBack (an action on the card). */
const saveAction = (label: string, run: () => void) => ({ accessibilityActions: [{ name: 'save', label }], onAccessibilityAction: () => run() });

/** A recipe published to Discover. Press and hold saves a copy to your recipes. */
export function DiscoverCard({ card, width, aspect = GRID_ASPECT }: { card: DiscoverCardData; width: number; aspect?: number }) {
  const open = useOpenDiscover();
  const { save, saved } = useDiscoverSave();
  const mine = saved(card.sourceUrl);
  const recipe = { id: `discover-${card.id}`, title: card.title, image: card.imageUrl ? { uri: card.imageUrl } : null, ...(card.crop ? { photoCrop: card.crop } : {}), ingredients: [], steps: [] } as unknown as Recipe;
  const keep = () => {
    if (mine) return;
    haptics.tap();
    void save(card.id, card.sourceUrl);
  };
  return (
    <View style={{ width }} testID={`discover-card-${card.id}`}>
      <PressableScale onPress={() => void open(card)} onLongPress={keep} {...(mine ? {} : saveAction('Save to your recipes', keep))} accessibilityHint={mine ? 'Opens the recipe' : 'Opens the recipe. Press and hold to save it'} accessibilityRole="button" accessibilityLabel={`${card.title}, by ${card.creatorHandle}, ${savesLabel(card.saves)}`}>
        <PhotoFrame recipe={recipe} radius={radii.card} style={{ width, aspectRatio: aspect }}>
          <SourceBadge source={card.source} />
        </PhotoFrame>
        {/* Every card: time · level (like the app's recipes); older servers without the time: saves. */}
        <CardText title={card.title} meta={card.minutes ? `${card.minutes} min · ${card.difficulty ?? 'Easy'}` : savesLabel(card.saves)} heart={!card.minutes && card.saves > 0} />
      </PressableScale>
      {/* Saves a copy to your recipes; once saved, the heart opens it. */}
      <View style={styles.heartSpot}>
        <HeartButton on={!!mine} onPress={() => (mine ? router.push({ pathname: '/recipe/[id]', params: { id: mine.id } }) : keep())} label={mine ? `Saved. Open ${card.title}` : `Save ${card.title} to your recipes`} />
      </View>
    </View>
  );
}

/**
 * A card that's still on its way (loading, or an import running in the background): a shimmering
 * photo and two text lines in the card's shape. `label` replaces the first line ("IMPORTING…").
 */
export function RecipeCardSkeleton({ width, aspect = GRID_ASPECT, label }: { width: number; aspect?: number; label?: string }) {
  return (
    <View style={{ width }} accessible accessibilityLabel={label ? label.toLowerCase() : 'Loading'} testID="skeleton-tile">
      <Skeleton style={{ width, aspectRatio: aspect, borderRadius: radii.card }} />
      <View style={styles.text}>
        {label ? <MonoLabel>{label}</MonoLabel> : <Skeleton style={{ width: width * 0.4, height: 10, borderRadius: radii.chip }} />}
        <Skeleton style={{ width: width * 0.85, height: 16, borderRadius: radii.small, marginTop: 8 }} />
        <Skeleton style={{ width: width * 0.55, height: 12, borderRadius: radii.chip, marginTop: 8 }} />
      </View>
    </View>
  );
}

/** Roughly one title letter's width (15pt Nunito 800): enough to tell one line from two. */
const LETTER = 8;
const TITLE_LINE = 20;
const ROW_GAP = 18;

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
  text: { paddingTop: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  badge: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26, borderRadius: radii.chip, overflow: 'hidden' },
  badgeInline: { position: 'relative', top: 0, left: 0 },
  grid: { flexDirection: 'row', alignItems: 'flex-start' },
  heartSpot: { position: 'absolute', top: 2, right: 2 },
  // 22pt to look at, 44pt to tap.
  heart: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heartIcon: { width: HEART, height: HEART, ...(Platform.OS === 'web' ? ({ filter: `drop-shadow(0 1px 3px ${shade(0.45)})` } as object) : { shadowColor: roles.ink, shadowOpacity: 0.45, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }) },
  heartFill: { position: 'absolute', top: 0, left: 0 },
});
