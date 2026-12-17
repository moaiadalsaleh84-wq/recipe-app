/**
 * A recipe's photo on a full-screen page, always sharp: the app's own photos have a tall version made for
 * this (data/tallPhotos); others are used at their full size. One with too few pixels isn't stretched:
 * it sits over a blurred, darker copy of itself (lib/reels fitPhoto).
 */
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { recipePhotos } from '../../data/recipePhotos';
import type { Recipe } from '../../data/mock';
import { tallPhotos } from '../../data/tallPhotos';
import { fitPhoto, liftForText, type PhotoFit, type TextBand } from '../../lib/reels';
import { photoUri } from '../../lib/photos';
import { imageFade } from '../../motion';
import { alpha, radii, roles, shade } from '../../theme';
import { RecipePhoto } from '../PhotoFrame';

type Size = { width: number; height: number };
/** Sizes of photos from links, once they've loaded (the same photo again is placed right from its first frame). */
const sizes = new Map<string, Size>();
const TALL: Size = { width: 1290, height: 2500 };
const CARD: Size = { width: 1600, height: 1200 };

function photoOf(recipe: Recipe): { source: number | { uri: string }; size: Size | null; key: string; blurhash?: string } | null {
  const image = recipe.image;
  if (!image) return null;
  const own = recipePhotos[recipe.id];
  if (own && image === own.card) {
    const tall = tallPhotos[recipe.id];
    return { source: tall ?? own.card, size: tall ? TALL : CARD, key: recipe.id, blurhash: own.blurhash };
  }
  if (typeof image === 'number') return { source: image, size: sizes.get(String(image)) ?? null, key: String(image) };
  // Yours or a creator's: the biggest version there is.
  const uri = recipe.importedImage && image.uri === recipe.importedImage.card ? recipe.importedImage.original : image.uri;
  return { source: { uri: photoUri(uri) }, size: sizes.get(uri) ?? null, key: uri, blurhash: recipe.importedImage?.blurhash };
}

/** Where this recipe's photo sits on a page that big (null until its size is known). */
export function reelPhotoFit(recipe: Recipe, page: Size): PhotoFit | null {
  const size = photoOf(recipe)?.size;
  return size ? fitPhoto(size, page, PixelRatio.get()) : null;
}

type Props = {
  recipe: Recipe;
  width: number;
  height: number;
  /** Text burned into the photo, and where the recipe's own name starts (pt from the top): the photo moves up to keep them apart. */
  text?: readonly TextBand[];
  clear?: number;
  /** Wraps the sharp photo inside its frame (the slow zoom). */
  wrap?: (photo: ReactNode) => ReactNode;
};

const NO_TEXT: readonly TextBand[] = [];
/** A photo that moved up fades into the dark over this much (pt). */
const FADE = 140;

export function ReelPhoto({ recipe, width, height, text = NO_TEXT, clear, wrap = (p) => p }: Props) {
  const photo = photoOf(recipe);
  const [loaded, setLoaded] = useState<{ key: string; size: Size } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  if (!photo || failed === photo.key) return <RecipePhoto recipe={{ ...recipe, image: null }} iconSize={96} />;
  const size = photo.size ?? (loaded?.key === photo.key ? loaded.size : null);
  const fit = size ? fitPhoto(size, { width, height }, PixelRatio.get()) : null;
  const lift = fit && clear ? liftForText(fit, text, clear, height) : 0;
  const common = { source: photo.source, contentFit: 'cover' as const, cachePolicy: 'memory-disk' as const, recyclingKey: photo.key, accessibilityIgnoresInvertColors: true };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: roles.night }]}>
      {fit && !fit.full ? (
        <>
          <Image {...common} blurRadius={30} style={StyleSheet.absoluteFill} testID="reel-backdrop" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: shade(0.4) }]} />
        </>
      ) : null}
      <View style={fit ? { position: 'absolute', left: fit.left, top: fit.top - lift, width: fit.width, height: fit.height, overflow: 'hidden', borderRadius: fit.left > 0 ? radii.card : 0, borderCurve: 'continuous' } : StyleSheet.absoluteFill}>
        {wrap(
          <Image
            {...common}
            placeholder={photo.blurhash ? { blurhash: photo.blurhash } : undefined}
            placeholderContentFit="cover"
            // Until its size is known it would be drawn full screen, maybe stretched: not shown yet.
            style={[StyleSheet.absoluteFill, { opacity: fit ? 1 : 0 }]}
            transition={imageFade}
            onLoad={(e) => {
              if (photo.size) return;
              const s = { width: e.source.width, height: e.source.height };
              sizes.set(photo.key, s);
              setLoaded({ key: photo.key, size: s });
            }}
            onError={() => setFailed(photo.key)}
          />,
        )}
        {lift > 0 && fit?.full ? <LinearGradient pointerEvents="none" colors={[alpha(roles.night, 0), roles.night]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE }} /> : null}
      </View>
    </View>
  );
}
