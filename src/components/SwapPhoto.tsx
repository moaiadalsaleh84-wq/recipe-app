/**
 * An imported recipe's photo. When its link changes (a cleaner crop is ready), the new photo loads out of
 * sight on top of the old one and then fades in over it; the old one is only taken away once it's fully
 * covered. So there's never a blank moment, and nothing moves: both fill the same frame.
 * Give it `key={recipe.id}`: another recipe starts afresh, without a fade from the previous one.
 */
import { Image, type ImageLoadEventData } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, type ImageStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { coverFade, imageFade } from '../motion';
import { Skeleton } from './ui';

/** The photo's corner radii. */
type Round = Pick<ImageStyle, 'borderRadius' | 'borderTopLeftRadius' | 'borderTopRightRadius' | 'borderBottomLeftRadius' | 'borderBottomRightRadius'>;
type Props = { uri: string; blurhash?: string; round: Round; onLoad: (e: ImageLoadEventData) => void; onError: () => void };

export function SwapPhoto({ uri, blurhash, round, onLoad, onError }: Props) {
  const [first] = useState({ uri, blurhash });
  const [latest, setLatest] = useState(uri);
  // Bottom to top: what's showing, then what's fading in.
  const [layers, setLayers] = useState([uri]);
  const [loaded, setLoaded] = useState(false);
  if (latest !== uri) {
    setLatest(uri);
    setLayers((l) => [...l.filter((x) => x !== uri), uri]);
  }
  return (
    <>
      {!first.blurhash && !loaded && <Skeleton style={[StyleSheet.absoluteFill, round]} />}
      {layers.map((layer) =>
        layer === first.uri ? (
          <Image
            key={layer}
            source={{ uri: layer }}
            placeholder={first.blurhash ? { blurhash: first.blurhash } : undefined}
            placeholderContentFit="cover"
            style={[StyleSheet.absoluteFill, round]}
            contentFit="cover"
            transition={imageFade}
            cachePolicy="memory-disk"
            onLoad={(e) => {
              setLoaded(true);
              onLoad(e);
            }}
            // Covered by a newer photo already: it doesn't matter any more.
            onError={() => layers.length === 1 && onError()}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <FadeOver
            key={layer}
            uri={layer}
            round={round}
            onCovered={() => {
              setLoaded(true);
              setLayers((l) => l.slice(Math.max(0, l.indexOf(layer))));
            }}
            // It can't be read: the photo under it simply stays.
            onError={() => setLayers((l) => (l.length > 1 ? l.filter((x) => x !== layer) : l))}
          />
        ),
      )}
    </>
  );
}

function FadeOver({ uri, round, onCovered, onError }: { uri: string; round: Round; onCovered: () => void; onError: () => void }) {
  const [ready, setReady] = useState(false);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (!ready) return;
    opacity.set(withTiming(1, coverFade));
    const done = setTimeout(onCovered, coverFade.duration + 100);
    return () => clearTimeout(done);
    // Starts once, when the photo is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, round, styles.clip, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} cachePolicy="memory-disk" onLoad={() => setReady(true)} onError={onError} accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
