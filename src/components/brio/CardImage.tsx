import { Image, type ImageProps } from 'expo-image';
import { useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native';
import type { Recipe } from '../../data/mock';
import { PhotoFrame } from '../PhotoFrame';

type Props = {
  recipe: Recipe;
  /** The photo to show; none, or one that fails to load, shows the no-photo plate (butter, thin outline, the source's icon). */
  source: ImageProps['source'];
  /** The plate's size, for the no-photo style. */
  plate: number;
  radius?: number;
  edge?: 'all' | 'bottom';
  style?: StyleProp<ViewStyle>;
};

/** A big photo of a dish that is never an empty grey block: a missing or broken picture becomes the no-photo plate. */
export function CardImage({ recipe, source, plate, radius = 0, edge = 'all', style }: Props) {
  const [failed, setFailed] = useState<unknown>(null);
  const key = source && typeof source === 'object' && 'uri' in source ? source.uri : source;
  const bare = useMemo(() => ({ ...recipe, image: null, importedImage: undefined }), [recipe]);
  if (!source || failed === key) return <PhotoFrame recipe={bare} radius={radius} edge={edge} plate={plate} style={style} />;
  return <Image source={source} contentFit="cover" onError={() => setFailed(key)} style={[StyleSheet.absoluteFill, style as object]} accessibilityIgnoresInvertColors />;
}
