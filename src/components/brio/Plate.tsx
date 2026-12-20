import { Image, type ImageProps } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { color, type } from '../../theme/brio';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Icon } from '../Icon';
import { Text } from '../Text';

type Props = {
  source: ImageProps['source'];
  size: number;
  /** A wide rim and a deep shadow, for the one dish a screen is about. */
  big?: boolean;
  label?: string;
  /** Without a photo: the dish's name, whose first letter goes on a butter plate. */
  name?: string;
  /** Without a photo, show only where the dish came from on the butter plate (no letter, no name). */
  mark?: 'tiktok' | 'instagram' | 'youtube' | 'web' | 'own';
  /** The photo is there (or failed). */
  onLoadEnd?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** A plate: a round photo with a white rim and a soft warm shadow. The rim sits outside `size`, as in the mockups. */
export function Plate({ source, size, big, label, name, mark, onLoadEnd, style }: Props) {
  const rim = big ? 8 : 3;
  const shadow = big ? `0px 26px 40px -14px rgba(60,30,0,0.45)` : `0px 6px 14px -4px rgba(60,30,0,0.35)`;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: source ? color.fill : color.butter, boxShadow: `0px 0px 0px ${rim}px ${color.paper}, ${shadow}` }, style]}>
      {source || (!name && !mark) ? (
        <Image source={source} onLoadEnd={onLoadEnd} contentFit="cover" accessibilityLabel={label} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : mark ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={label}>
          {mark === 'web' ? <Icon name="sourceWeb" size={size * 0.3} color={color.ink} /> : mark === 'own' ? <Icon name="bookClosed" size={size * 0.3} color={color.ink} /> : <FontAwesome6 name={mark} brand size={size * 0.3} color={color.ink} />}
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text maxFontSizeMultiplier={1} style={[type.s, { fontSize: size * 0.45, lineHeight: size * 0.6 }]}>{name!.trim().charAt(0).toUpperCase()}</Text>
        </View>
      )}
    </View>
  );
}
