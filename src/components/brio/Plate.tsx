import { Image, type ImageProps } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { color, type } from '../../theme/brio';
import { Text } from '../Text';

type Props = {
  source: ImageProps['source'];
  size: number;
  /** A wide rim and a deep shadow, for the one dish a screen is about. */
  big?: boolean;
  label?: string;
  /** Without a photo: the dish's name, whose first letter goes on a butter plate. */
  name?: string;
  /** Without a photo, write the whole name on the butter plate (like a recipe card), not just its first letter. */
  nameCard?: boolean;
  /** The photo is there (or failed). */
  onLoadEnd?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** A plate: a round photo with a white rim and a soft warm shadow. The rim sits outside `size`, as in the mockups. */
export function Plate({ source, size, big, label, name, nameCard, onLoadEnd, style }: Props) {
  const rim = big ? 8 : 3;
  const shadow = big ? `0px 26px 40px -14px rgba(60,30,0,0.45)` : `0px 6px 14px -4px rgba(60,30,0,0.35)`;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: source ? color.fill : color.butter, boxShadow: `0px 0px 0px ${rim}px ${color.paper}, ${shadow}` }, style]}>
      {source || !name ? (
        <Image source={source} onLoadEnd={onLoadEnd} contentFit="cover" accessibilityLabel={label} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: nameCard ? 'flex-start' : 'center', paddingHorizontal: nameCard ? size * 0.14 : 0, paddingTop: nameCard ? size * 0.11 : 0 }}>
          {nameCard ? (
            <Text maxFontSizeMultiplier={1} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6} style={[type.s, { fontSize: Math.max(13, size * 0.115), lineHeight: Math.max(15, size * 0.135), textAlign: 'center' }]}>
              {name.trim()}
            </Text>
          ) : (
            <Text maxFontSizeMultiplier={1} style={[type.s, { fontSize: size * 0.45, lineHeight: size * 0.6 }]}>{name.trim().charAt(0).toUpperCase()}</Text>
          )}
        </View>
      )}
    </View>
  );
}
