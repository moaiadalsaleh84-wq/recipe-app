import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { imageFade } from '../../motion';
import { Skeleton } from '../ui';
import { color } from '../../theme/brio';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Icon } from '../Icon';
import type { DustInfo } from '../../lib/dust';
import { Dust } from './Dust';

type Props = {
  source: ImageProps['source'];
  size: number;
  /** A wide rim and a deep shadow, for the one dish a screen is about. */
  big?: boolean;
  label?: string;
  /** Without a photo: the butter plate with the mark (the book when no `mark`). */
  name?: string;
  /** Without a photo: where the dish came from, on the butter plate, as on the recipe page. */
  mark?: 'tiktok' | 'instagram' | 'youtube' | 'web' | 'own';
  /** The photo is there (or failed). */
  onLoadEnd?: () => void;
  /** Never a grey circle while the photo loads: its blurred colors (the app's own photos) or a shimmer, then it fades in. */
  soft?: { blurhash?: string };
  /** No white rim and no shadow (a row of small plates that must not look selected). */
  flat?: boolean;
  /** A saved recipe you never cooked, once it gathers dust: the dust lies over the plate (lib/dust). `seed`: the recipe's id. */
  dust?: (Pick<DustInfo, 'stage'> & { seed: string }) | null;
  style?: StyleProp<ViewStyle>;
};

/** A plate: a round photo with a white rim and a soft warm shadow. The rim sits outside `size`, as in the mockups. */
export function Plate({ source, size, big, label, name, mark, onLoadEnd, soft, flat, dust, style }: Props) {
  const [loaded, setLoaded] = useState(false);
  // A photo that can't load is the no-photo plate, never an empty grey circle.
  const [failed, setFailed] = useState<unknown>(null);
  const key = source && typeof source === 'object' && 'uri' in source ? source.uri : source;
  const broken = !!source && failed === key;
  const rim = big ? 8 : 3;
  const shadow = big ? `0px 26px 40px -14px rgba(60,30,0,0.45)` : `0px 6px 14px -4px rgba(60,30,0,0.35)`;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: source && !broken ? color.fill : color.butter, ...(source && !broken ? null : { borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.2)' }), boxShadow: flat ? 'none' : `0px 0px 0px ${rim}px ${color.paper}, ${shadow}` }, style]}>
      {(source && !broken) || (!source && !name && !mark) ? (
        <>
          {soft && !soft.blurhash && !loaded && <Skeleton style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2 }} />}
          <Image
            source={source}
            placeholder={soft?.blurhash ? { blurhash: soft.blurhash } : undefined}
            placeholderContentFit="cover"
            transition={soft ? imageFade : undefined}
            onError={() => setFailed(key)}
            onLoadEnd={() => {
              setLoaded(true);
              onLoadEnd?.();
            }}
            contentFit="cover"
            accessibilityLabel={label}
            style={{ width: size, height: size, borderRadius: size / 2 }}
          />
        </>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={label}>
          {(() => {
            const m = mark ?? 'own';
            const px = size < 36 ? size * 0.55 : size * 0.4;
            return m === 'web' ? <Icon name="sourceWeb" size={px} color={color.ink} /> : m === 'own' ? <Icon name="bookClosed" size={px} color={color.ink} /> : <FontAwesome6 name={m} brand size={px} color={color.ink} />;
          })()}
        </View>
      )}
      {!!dust && <Dust stage={dust.stage} seed={dust.seed} radius={size / 2} size={size} />}
    </View>
  );
}
