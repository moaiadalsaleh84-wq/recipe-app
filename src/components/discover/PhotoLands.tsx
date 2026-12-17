/**
 * Discover's feed → the recipe page: the photo you tapped starts exactly where it was, closes up into the
 * page's header and dissolves into the header's own photo. The page is complete underneath from the
 * first frame. Transforms and opacity only, on the UI thread.
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Crop } from '../../lib/discoverApi';
import type { ReelHandoff } from '../../lib/reelHandoff';
import { photoLands } from '../../motion';
import { ReelPhoto, reelPhotoFit } from './ReelPhoto';

export function PhotoLands({ reel, crop, width, heroHeight, onDone }: { reel: ReelHandoff; crop: Crop | null; width: number; heroHeight: number; onDone: () => void }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      withDelay(
        photoLands.delay,
        withTiming(1, { duration: photoLands.ms, easing: photoLands.easing }, (done) => {
          if (done) scheduleOnRN(onDone);
        }),
      ),
    );
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // How far the window closes, and how far the photo moves so the same part of the food ends in the header.
  const closes = reel.height - heroHeight;
  const fit = reelPhotoFit(reel.recipe, { width, height: reel.height });
  const middle = fit ? fit.top + fit.height / 2 + ((crop ? crop.y + crop.h / 2 : 0.5) - 0.5) * fit.drawnHeight : reel.height / 2;
  const moves = heroHeight / 2 - middle;

  const frame = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0.62, 1], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: -closes * p.get() }],
  }));
  const photo = useAnimatedStyle(() => ({ transform: [{ translateY: (closes + moves) * p.get() }, { scale: interpolate(p.get(), [0, 1], [reel.zoom, 1]) }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.frame, { width, height: reel.height }, frame]} testID="photo-lands">
      <Animated.View style={[StyleSheet.absoluteFill, photo]}>
        <View style={StyleSheet.absoluteFill}>
          <ReelPhoto recipe={reel.recipe} width={width} height={reel.height} instant />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Over the page, under its back, share and heart buttons.
  frame: { position: 'absolute', top: 0, left: 0, overflow: 'hidden', zIndex: 5 },
});
