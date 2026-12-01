import { Link, router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { memo, useEffect } from 'react';
import type { Recipe } from '../data/mock';
import { useStoreGetter, useStoreSelector } from '../state/store';
import { haptics } from '../lib/haptics';
import { fonts, useTheme, pop } from '../theme';
import { nb, duration, noWidow } from '../lib/text';
import { Icon } from './Icon';
import { PhotoFrame, RecipePhoto } from './PhotoFrame';
import { PressableScale } from './PressableScale';
import { PopButton } from './pop/PopButton';
import { PopIconButton } from './pop/PopIconButton';
import { Sticker } from './pop/Sticker';
import { Skeleton } from './ui';
import { foxReact } from './mascot/foxReact';
import { useToast } from './Toast';
import { weekDaysFor } from '../lib/week';
import { todayIndex } from '../lib/tonightPick';

export const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });

export { RecipePhoto };

/** Imported from a website: a tiny link mark in the picture's corner. (Videos have none: no play button on cards.) */
function SourceMark({ recipe }: { recipe: Recipe }) {
  const t = useTheme();
  if (recipe.source !== 'web') return null;
  return (
    <View style={[styles.sourceMark, { backgroundColor: t.pop.white, borderColor: t.pop.white }]} accessible accessibilityLabel="Imported from a website" testID="source-mark">
      <Icon name="link" size={11} color={t.pop.ink} weight="bold" />
    </View>
  );
}

/** Heart button used on cards and rows: tap to like (with a little burst), tap again to undo. */
export function FavoriteButton({ recipe, onPhoto }: { recipe: Recipe; onPhoto?: boolean }) {
  const t = useTheme();
  // Only this heart re-renders when it changes (not every card on the screen).
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const getStore = useStoreGetter();
  const onPress = () => {
    const now = getStore().toggleFavorite(recipe.id);
    // No message: the heart itself shows it (tap it again to undo). A light tap either way, and the
    // fox looks happy for a moment when you like something.
    haptics.tap();
    if (now) foxReact('playful');
  };
  const label = fav ? `Remove ${recipe.title} from Favorites` : `Add ${recipe.title} to Favorites`;
  if (onPhoto) {
    // On photos: a small solid white circle (34pt) inside a full 44pt tap area.
    return (
      <PressableScale onPress={onPress} haptic={null} scaleTo={0.96} accessibilityLabel={label} style={styles.favTap}>
        <View style={styles.favDot}>
          <HeartIcon on={fav} size={17} offColor={pop.ink} />
        </View>
      </PressableScale>
    );
  }
  return (
    <PressableScale onPress={onPress} haptic={null} accessibilityLabel={label} style={styles.favTap}>
      <HeartIcon on={fav} size={20} offColor={t.colors.secondaryLabel} />
    </PressableScale>
  );
}

/**
 * The favorite heart: liking it fills it berry with a soft 250 ms color fade (the outline stays
 * underneath); un-liking fades the fill out. No scaling, no burst. Reduce Motion: it just changes.
 */
export function HeartIcon({ on, size, offColor }: { on: boolean; size: number; offColor: string }) {
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    fill.set(reduceMotion ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 250, easing: Easing.out(Easing.cubic) }));
  }, [on, reduceMotion, fill]);
  const filled = useAnimatedStyle(() => ({ opacity: fill.get() }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="heart" size={size} color={offColor} weight="bold" />
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, filled]}>
        <Icon name="heartFill" size={size} color={pop.berry} weight="bold" />
      </Animated.View>
    </View>
  );
}

const useMeta = () => (r: Recipe) => `${duration(r.minutes)} · ${nb(r.calories, 'kcal')}`;

/** The one meta line under a card's title: "75 min · Easy". */
export const cardMeta = (r: Pick<Recipe, 'minutes' | 'difficulty'>) => `${duration(r.minutes)}\u00A0· ${r.difficulty}`;

/**
 * Under a card's photo, with no box around it (Pinterest style): the title (Nunito 800 16, two
 * lines, then "…"; the full title is on the recipe page) and one meta line (Nunito 700 13, muted,
 * never wraps). Shared by recipe cards and Discover cards.
 */
export function CardText({ title, meta, metaTestID }: { title: string; meta: string; metaTestID?: string }) {
  const t = useTheme();
  return (
    <View style={styles.cardBody}>
      {/* Never one word alone on the second line ("Crispy Rice Salmon / Bites"). */}
      <Text style={[styles.cardTitle, { color: t.colors.label }]} numberOfLines={2}>
        {noWidow(title)}
      </Text>
      <Text style={[styles.cardMetaText, { color: t.colors.secondaryLabel }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} testID={metaTestID}>
        {meta}
      </Text>
    </View>
  );
}

/**
 * Grid and row card: a 4:5 photo (radius 16, no outline) with the text underneath and no box.
 * Pressed: the whole card dims and settles to 97% (100 ms). The heart floats on the photo.
 */
export const RecipeCard = memo(RecipeCardView);

/** (Memoized above: a card redraws only when its recipe or width change.) */
function RecipeCardView({ recipe, width }: { recipe: Recipe; width: number; /** Older prop: cards have no box now. */ color?: string }) {
  const actions = useCardActions(recipe);
  const label = `${recipe.title}, ${recipe.minutes} minutes, ${recipe.difficulty}`;
  const photo = (
    <PhotoFrame recipe={recipe} radius={16} style={styles.imageWrap}>
      <SourceMark recipe={recipe} />
    </PhotoFrame>
  );
  const face = (zoom: boolean) => (
    <>
      {/* iPhone (iOS 18+): the photo grows into the recipe page's hero (the system zoom transition). */}
      {zoom ? <Link.AppleZoom>{photo}</Link.AppleZoom> : photo}
      <CardText title={recipe.title} meta={cardMeta(recipe)} />
    </>
  );
  return (
    // The heart sits beside the card's button, not inside it (a button inside a button confuses
    // screen readers and the web).
    <View style={{ width }}>
      {Platform.OS === 'ios' ? (
        // iPhone: tap opens the recipe; press and hold for the system menu (Cook, Add to plan, Favorite).
        <Link href={{ pathname: '/recipe/[id]', params: { id: recipe.id } }} asChild>
          <Link.Trigger>
            <PressableScale haptic={null} accessibilityLabel={label} accessibilityHint="Opens the recipe. Press and hold for more">
              {face(true)}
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
        <PressableScale onPress={() => openRecipe(recipe.id)} haptic={null} accessibilityLabel={label} accessibilityHint="Opens the recipe">
          {face(false)}
        </PressableScale>
      )}
      <View style={styles.favOnPhoto}>
        <FavoriteButton recipe={recipe} onPhoto />
      </View>
    </View>
  );
}

/** The card's press-and-hold menu: cook it, put it on the plan (the next free dinner), favorite it. */
function useCardActions(recipe: Recipe) {
  // The heart state is all this card listens to; the actions read the store when tapped.
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const getStore = useStoreGetter();
  const toast = useToast();
  return {
    fav,
    cook: () => router.push({ pathname: '/cook/[id]', params: { id: recipe.id } }),
    addToPlan: () => {
      // The next dinner without a meal, from today to Sunday (or tonight when the week is full).
      const { plan, setMeal } = getStore();
      const today = todayIndex();
      const day = [0, 1, 2, 3, 4, 5, 6].find((d) => d >= today && !plan[d]?.Dinner) ?? today;
      const before = plan[day]?.Dinner ?? null;
      setMeal(day, 'Dinner', recipe.id);
      haptics.success();
      toast({ message: `Added to ${day === today ? 'tonight' : `${weekDaysFor()[day].long}’s dinner`}`, icon: 'calendar', action: { label: 'Undo', onPress: () => setMeal(day, 'Dinner', before) } });
    },
    favorite: () => {
      const now = getStore().toggleFavorite(recipe.id);
      haptics.tap();
      if (now) foxReact('playful');
    },
  };
}

/** A lighter card shadow (3pt) for recipe and Discover cards. */
/** Older name: cards are flat now (no shadow). */
export const CARD_DEPTH = 0;

export function RecipeCardSkeleton({ width }: { width: number }) {
  const t = useTheme();
  return (
    <View style={{ width }} accessibilityLabel="Loading recipe">
      <Skeleton style={[styles.imageWrap, { borderRadius: t.radius.lg }]} />
      <Skeleton style={{ height: 16, marginTop: 10, width: '85%' }} />
      <Skeleton style={{ height: 12, marginTop: 8, width: '50%' }} />
    </View>
  );
}

/**
 * "Tonight's pick": a PopCard with the photo (ink line under it), a straight tomato sticker, the
 * name, "25 min · you have 3 of 6", and a big "Cook it!" button that opens Get ready.
 */
export function TonightCard({
  recipe,
  label,
  have,
  needed,
  onCook,
  onShuffle,
  note,
  sticker = 'Tonight’s pick',
}: {
  recipe: Recipe;
  /** For screen readers: why it's featured. */
  label: string;
  /** The sticker on the photo: "Tonight's pick", or "Today's pick" in the morning. */
  sticker?: string;
  have: number;
  needed: number;
  onCook: () => void;
  /** "Show me another": a shuffle button next to Cook it. */
  onShuffle?: () => void;
  /** A small line under the meta, e.g. why it was picked. */
  note?: string;
}) {
  const t = useTheme();
  return (
    // No box: a big 16:10 photo (it opens the recipe), the title, one meta line and ONE button.
    <View style={{ gap: 12 }}>
      <View>
        <PressableScale onPress={() => openRecipe(recipe.id)} haptic={null} accessibilityLabel={`${label}: ${recipe.title}, ${recipe.minutes} minutes`} accessibilityHint="Opens the recipe">
          <PhotoFrame recipe={recipe} iconSize={48} radius={16} style={styles.tonightPhoto}>
            <SourceMark recipe={recipe} />
          </PhotoFrame>
          <View style={styles.tonightText}>
            <Text style={[t.type.title2, { color: t.colors.label }]} numberOfLines={2}>
              {recipe.title}
            </Text>
            <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]} numberOfLines={1} testID="tonight-meta">
              {duration(recipe.minutes)} · {needed === 0 ? recipe.difficulty : have === 0 ? nb(needed, needed === 1 ? 'ingredient' : 'ingredients') : `you have ${have} of\u00A0${needed}`}
            </Text>
            {note ? (
              <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]} numberOfLines={2} testID="tonight-note">
                {note}
              </Text>
            ) : null}
          </View>
        </PressableScale>
        <Sticker label={sticker} rotate={0} style={styles.tonightSticker} />
        <View style={styles.featuredFav}>
          <FavoriteButton recipe={recipe} onPhoto />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <PopButton label="Cook it" iconRight="arrowRight" onPress={onCook} accessibilityLabel={`Cook ${recipe.title}`} style={{ flex: 1 }} />
        {onShuffle && <PopIconButton icon="shuffle" size={52} iconSize={22} onPress={onShuffle} accessibilityLabel="Show me another" testID="tonight-shuffle" />}
      </View>
    </View>
  );
}

/** List row with a rounded photo, used in Saved, Plan and the picker. */
export function RecipeRow({
  recipe,
  onPress,
  subtitle,
  trailing,
  accessibilityHint = 'Opens the recipe',
  metaLines,
  label,
  thumb = 64,
}: {
  recipe: Recipe;
  onPress?: () => void;
  subtitle?: string;
  trailing?: React.ReactNode;
  accessibilityHint?: string;
  /** Meta on its own lines instead of `subtitle` (Nunito 700, 15, muted), e.g. ["Breakfast", "40 min · 410 kcal"]. */
  metaLines?: string[];
  /** A small label above the title ("Dinner"). */
  label?: string;
  /** Thumbnail size (64 by default). */
  thumb?: number;
}) {
  const t = useTheme();
  const meta = useMeta();
  return (
    <View style={styles.row}>
      <PressableScale onPress={onPress ?? (() => openRecipe(recipe.id))} scaleTo={0.98} accessibilityLabel={`${recipe.title}, ${metaLines ? metaLines.join(', ') : (subtitle ?? meta(recipe))}`} accessibilityHint={accessibilityHint} style={styles.rowMain}>
        <PhotoFrame recipe={recipe} iconSize={24} radius={16} square style={{ width: thumb, height: thumb }} />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          {label ? <Text style={[styles.metaLine, { color: t.colors.secondaryLabel, fontSize: 13, lineHeight: 17 }]} numberOfLines={1}>{label}</Text> : null}
          <Text style={[t.type.title3, t.noWidows.balanced, { color: t.colors.label }]} numberOfLines={2} {...t.noWidows.props}>{recipe.title}</Text>
          {metaLines ? (
            metaLines.map((line) => (
              <Text key={line} style={[styles.metaLine, { color: t.colors.secondaryLabel }]}>
                {line}
              </Text>
            ))
          ) : (
            <Text style={[t.type.caption1, { color: t.colors.secondaryLabel }]} numberOfLines={1}>{subtitle ?? meta(recipe)}</Text>
          )}
        </View>
        {!trailing && <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />}
      </PressableScale>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  // Photos (4:3) with a thick ink line underneath.
  // Flush with the card's top border (no gap): the photo's top corners follow the card's inner curve (24 − 2.5).
  sourceMark: { position: 'absolute', left: 8, bottom: 8, width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // Photo first: 4:5 portrait, the whole card's width.
  imageWrap: { width: '100%', aspectRatio: 4 / 5, borderWidth: 0 },
  cardWhite: { flexGrow: 1, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  // 14pt inside on every side; the meta sits at the bottom so cards in a row line up.
  // Text under the photo: no box, a little air above, title then meta.
  // On the same 16pt edge as the photo above it.
  cardBody: { paddingTop: 8, gap: 2 },
  // Fredoka 700, 17, up to 2 lines then "…".
  // Card title: Nunito 800, 16, max 2 lines.
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  // Nunito 700, 13, one line.
  cardCreator: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  // Nunito 700, 14: "75 min · Easy".
  // Meta: Nunito 700, 13, muted, one line.
  cardMetaText: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  favOnPhoto: { position: 'absolute', top: 2, right: 2 },
  favTap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  favDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: pop.white,
    // A soft shadow lifts it off the photo (no outline).
    boxShadow: '0 2px 8px rgba(27, 19, 64, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tonightPhoto: { width: '100%', aspectRatio: 16 / 10 },
  tonightText: { paddingTop: 10, gap: 2 },
  // The white part of the card below the photo (the card's face is ink behind the photo).
  tonightWhite: { backgroundColor: pop.white },
  tonightBottom: { backgroundColor: pop.white, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  tonightBtn: { marginHorizontal: 16, marginTop: 12 },
  seeRecipe: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginBottom: 4 },
  tonightSticker: { position: 'absolute', top: 12, left: 12 },
  featuredFav: { position: 'absolute', top: 4, right: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  metaLine: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingLeft: 12, paddingRight: 8, minHeight: 84 },
});
