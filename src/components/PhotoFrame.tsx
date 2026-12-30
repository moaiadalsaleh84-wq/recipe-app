/**
 * THE frame for every photo in the app (cards, Tonight's pick, the recipe page, thumbnails).
 *
 * Why: a photo with rounded corners inside an ink border is drawn with soft (anti-aliased) edges.
 * Whatever sits behind those edges shows through as a hairline. When that was white, every photo
 * had a thin light line at the top and in the corners. Here the frame's background is ink, so
 * any sub-pixel gap shows ink and disappears into the border.
 *
 *   outer: radius R, 2.5pt ink border, overflow hidden, ink background
 *   photo: no border, margin or padding, fills the frame, radius R − 2.5 on the corners that
 *          touch the border
 *
 * Inside a card that already draws the outer ink border (`edge="bottom"`): only the line under
 * the photo is drawn here, the top corners follow the card's inner curve, and the card's face
 * behind the photo must be ink too (see RecipeCard).
 */
import { Image } from 'expo-image';
import { imageFade } from '../motion';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Recipe, RecipeImage } from '../data/mock';
import { recipePhotos } from '../data/recipePhotos';
import { photoUri } from '../lib/photos';
import { roles } from '../theme';
import { color, type as brio } from '../theme/brio';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Grain } from './brio/Screen';
import { Icon } from './Icon';
import { isLowResolution } from '../lib/crop';
import { SwapPhoto } from './SwapPhoto';
import { Text } from './Text';
import { Skeleton } from './ui';

/** Photos have no outline now (the flat design): 0. Kept as a name so callers still line up. */
export const PHOTO_BORDER = 0;

export type PhotoCorners = 'all' | 'top';

/** Border radii for the chosen corners only. */
type Radii = { borderRadius?: number; borderTopLeftRadius?: number; borderTopRightRadius?: number; borderBottomLeftRadius?: number; borderBottomRightRadius?: number };
export function cornerRadii(r: number, corners: PhotoCorners): Radii {
  return corners === 'all'
    ? { borderRadius: r }
    : { borderTopLeftRadius: r, borderTopRightRadius: r, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 };
}


/** The recipe's photo, or a cozy placeholder for recipes added without one. */
export function RecipePhoto({
  recipe,
  radius = 0,
  square = false,
  hero = false,
  corners = 'all',
  plate = 0,
}: {
  recipe: Recipe;
  /** A suggestion card without a photo: the plate style, with the mark at 40% of this width. */
  plate?: number;
  /** Corner radius of the photo itself: the frame's radius minus its border (2.5). */
  radius?: number;
  /** A square spot (thumbnails, circles): uses the 1:1 crop when the recipe has one. */
  square?: boolean;
  /** The recipe page's big 4:3 photo: an imported recipe's 4:3 crop (or its original). */
  hero?: boolean;
  /** Which corners `radius` rounds (photos at the top of a card: only the top ones). */
  corners?: PhotoCorners;
}) {
  const round = cornerRadii(radius, corners);
  // Remembers which image failed (an expired link), so a new photo gets a fresh try.
  const [failed, setFailed] = useState<RecipeImage>(null);
  const [loaded, setLoaded] = useState<RecipeImage>(null);
  // A picture too small to look sharp: the tinted placeholder instead (never blurry).
  const [tooSmall, setTooSmall] = useState<RecipeImage>(null);
  const image = recipe.image;
  // Only the imported picture itself: your own photo of the dish always shows.
  const showsImported = !!recipe.importedImage && !!image && typeof image === 'object' && image.uri === recipe.importedImage.card;
  const lowQuality = (showsImported && !!recipe.importedImage?.lowQuality) || (!!image && image === tooSmall);
  if (image && image !== failed && !lowQuality) {
    // The app's own photos have a 1:1 crop and a blurhash; a photo you picked yourself doesn't.
    const set = recipePhotos[recipe.id];
    const own = set && image === set.card ? set : undefined;
    // An imported picture has its own card and thumbnail crops (and maybe a blurhash).
    const imp = recipe.importedImage && typeof image === 'object' && image.uri === recipe.importedImage.card ? recipe.importedImage : undefined;
    const source = own
      ? square
        ? own.square
        : own.card
      : typeof image === 'number'
        ? image
        : { uri: photoUri(imp && square ? imp.square : imp && hero ? (imp.hero ?? imp.original) : image.uri) };
    const blurhash = own ? (square ? own.squareBlurhash : own.blurhash) : imp?.blurhash;
    // A Discover photo with the owner's crop (4:3 spots): the chosen part fills the frame.
    const crop = !square && !own && recipe.photoCrop ? recipe.photoCrop : null;
    if (crop) {
      return (
        <View style={[StyleSheet.absoluteFill, round, { overflow: 'hidden' }]}>
          {/* While it loads: a shimmer, never the frame's white. */}
          {loaded !== image && <Skeleton style={[StyleSheet.absoluteFill, round]} />}
          <Image
            source={source}
            style={{ position: 'absolute', width: `${100 / crop.w}%`, height: `${100 / crop.h}%`, left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%` }}
            contentFit="cover"
            transition={imageFade}
            cachePolicy="memory-disk"
            recyclingKey={recipe.id}
            onLoad={(e) => {
              setLoaded(image);
              if (typeof image === 'object' && isLowResolution(e.source.width, e.source.height)) setTooSmall(image);
            }}
            onError={() => setFailed(image)}
            accessibilityIgnoresInvertColors
          />
        </View>
      );
    }
    if (imp && typeof source === 'object') {
      return (
        <SwapPhoto
          key={recipe.id}
          uri={source.uri}
          blurhash={blurhash}
          round={round}
          onLoad={(e) => {
            if (isLowResolution(e.source.width, e.source.height)) setTooSmall(image);
          }}
          onError={() => setFailed(image)}
        />
      );
    }
    // While it loads: the blurred photo (or a shimmer for your own photos); then the photo fades in
    // (250ms). Cached on disk and in memory.
    return (
      <>
        {!blurhash && loaded !== image && <Skeleton style={[StyleSheet.absoluteFill, round]} />}
        <Image
          source={source}
          placeholder={blurhash ? { blurhash } : undefined}
          placeholderContentFit="cover"
          style={[StyleSheet.absoluteFill, round]}
          contentFit="cover"
          transition={imageFade}
          cachePolicy="memory-disk"
          recyclingKey={recipe.id}
          onLoad={(e) => {
            setLoaded(image);
            // Linked pictures (Discover, imports) are checked once they load.
            if (typeof image === 'object' && isLowResolution(e.source.width, e.source.height)) setTooSmall(image);
          }}
          onError={() => setFailed(image)}
          accessibilityIgnoresInvertColors
        />
      </>
    );
  }
  // No photo (or it wouldn't load): a butter card with the dish's name and where it came from. Thumbnails: only where it came from.
  const title = recipe.title?.trim() ?? '';
  const logo = recipe.source === 'tiktok' || recipe.source === 'instagram' || recipe.source === 'youtube' ? recipe.source : null;
  // The recipe page's header without a photo: a low butter band with where it came from, small, above the sheet's edge.
  if (hero) {
    const from = recipe.source === 'tiktok' ? 'TikTok' : recipe.source === 'instagram' ? 'Instagram' : recipe.source === 'youtube' ? 'YouTube' : recipe.source === 'web' ? 'The web' : 'Your recipe';
    // Your own recipe has "Add a photo" at the right: the label moves to the left, so they never overlap.
    const withButton = !!recipe.custom && !logo && recipe.source !== 'web';
    return (
      <View style={[StyleSheet.absoluteFill, styles.noPhoto, styles.heroBand, { ...round }]} testID="photo-placeholder">
        {/* The same kitchen doodles as the other butter surfaces. */}
        <Grain />
        <View style={[styles.fromRow, withButton && styles.fromStart]}>
          {logo ? <FontAwesome6 name={logo} brand size={22} color={color.ink} /> : recipe.source === 'web' ? <Icon name="sourceWeb" size={22} color={color.ink} /> : <Icon name="bookClosed" size={22} color={color.ink} />}
          <Text style={[brio.s, styles.name]} maxFontSizeMultiplier={1.1} numberOfLines={1}>{from}</Text>
        </View>
      </View>
    );
  }
  // A card in a row of suggestions: the plate style (thin outline, big mark); the name sits under the card.
  if (plate) {
    const px = Math.round(plate * 0.4);
    return (
      <View style={[StyleSheet.absoluteFill, styles.noPhoto, styles.plate, { ...round }]} testID="photo-placeholder">
        {logo ? <FontAwesome6 name={logo} brand size={px} color={color.ink} /> : recipe.source === 'web' ? <Icon name="sourceWeb" size={px} color={color.ink} /> : <Icon name="bookClosed" size={px} color={color.ink} />}
      </View>
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.noPhoto, { ...round }]} testID="photo-placeholder">
      {square ? (
        logo ? <FontAwesome6 name={logo} brand size={18} color={color.ink} /> : recipe.source === 'web' ? <Icon name="sourceWeb" size={18} color={color.ink} /> : <Icon name="bookClosed" size={18} color={color.ink} />
      ) : (
        <>
          {logo ? <FontAwesome6 name={logo} brand size={20} color={color.ink} /> : recipe.source === 'web' ? <Icon name="sourceWeb" size={20} color={color.ink} /> : null}
          <Text style={[brio.s, styles.name, styles.cardName]} numberOfLines={3} maxFontSizeMultiplier={1.1}>
            {title}
          </Text>
        </>
      )}
    </View>
  );
}

type Props = {
  /** The frame's outer corner radius. */
  radius: number;
  /** Which corners are rounded (cards: only the top ones). */
  corners?: PhotoCorners;
  /** "all": a 2.5pt ink border all round. "bottom": only the line under the photo (inside a card). */
  edge?: 'all' | 'bottom';
  /** A recipe's photo (or its tinted placeholder)… */
  recipe?: Recipe;
  /** …or any picture by link. */
  uri?: string | null;
  /** Thumbnails: the recipe's 1:1 crop. */
  square?: boolean;
  /** The recipe page's 4:3 hero: an imported recipe's 4:3 crop. */
  hero?: boolean;
  /** Size of the pot on the placeholder. */
  iconSize?: number;
  /** Behind a picture that has no recipe (while loading or missing). Never white. */
  placeholderColor?: string;
  onError?: () => void;
  accessibilityLabel?: string;
  /** A suggestion card without a photo: the plate style, with the mark at 40% of this width. */
  plate?: number;
  /** Size and layout of the frame. */
  style?: StyleProp<ViewStyle>;
  /** On top of the photo: stickers, buttons, a placeholder icon. */
  children?: ReactNode;
  testID?: string;
};

export function PhotoFrame({ radius, corners = 'all', edge = 'all', recipe, uri, square, hero, plate, iconSize, placeholderColor, onError, accessibilityLabel, style, children, testID }: Props) {
  // The photo's own corners: inside the border on the corners that touch it.
  const inner = Math.max(0, edge === 'all' ? radius - PHOTO_BORDER : radius);
  const border: ViewStyle = edge === 'all' ? { borderWidth: PHOTO_BORDER } : { borderBottomWidth: PHOTO_BORDER };
  return (
    <View style={[styles.frame, cornerRadii(radius, corners), border, style]} testID={testID}>
      {recipe ? (
        <RecipePhoto recipe={recipe} square={square} hero={hero} radius={inner} corners={corners} plate={plate} />
      ) : (
        <View style={[StyleSheet.absoluteFill, cornerRadii(inner, corners), placeholderColor ? { backgroundColor: placeholderColor } : null]}>
          {uri ? (
            <Image
              source={{ uri: photoUri(uri) }}
              style={[StyleSheet.absoluteFill, cornerRadii(inner, corners)]}
              contentFit="cover"
              transition={imageFade}
              cachePolicy="memory-disk"
              recyclingKey={uri}
              onError={onError}
              accessibilityLabel={accessibilityLabel}
              accessibilityIgnoresInvertColors
            />
          ) : null}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.2)' },
  noPhoto: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, backgroundColor: color.butter },
  name: { textAlign: 'center' },
  heroBand: { justifyContent: 'flex-end', paddingBottom: 32 + 14 },
  fromRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fromStart: { alignSelf: 'flex-start', marginLeft: 4 },
  // Stays clear of the time chip in a tile's corner.
  cardName: { fontSize: 16, lineHeight: 19, marginBottom: 20 },
  // No outline; a soft surface behind the photo while it loads.
  frame: { overflow: 'hidden', borderColor: 'transparent', backgroundColor: roles.surface, borderCurve: 'continuous' },
});
