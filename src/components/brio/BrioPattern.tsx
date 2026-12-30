/**
 * Brio's signature pattern: a very faint print of kitchen doodles for butter surfaces only (whisk, fried egg, chili,
 * fork, spoon, knife, chopsticks, tomato, garlic, pan, noodle bowl, pot, leaf), drawn in ink. Inside the app it is 6.5%
 * ink; on share cards 8%, so it shows on a phone story. One line weight, round caps and joins, every drawing turned a
 * little differently and a little bigger or smaller, and never the same one twice side by side.
 *
 * The same density on every phone: a cell is 62 points wherever the surface starts, and each cell's drawing depends
 * only on its place, so a wider phone just shows more of the same print. It is drawn once (one SVG, memoized by size)
 * and the layer is cached as a bitmap, so it costs nothing while scrolling.
 */
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { color } from '../../theme/brio';
import { DOODLES } from './doodles';
import { items } from './patternCells';

/** Ink at 5 to 8%: 6.5% in the app. */
export const PATTERN_OPACITY = 0.065;
/** On a share card (a phone story): 8%. */
export const CARD_PATTERN_OPACITY = 0.08;
/** One line weight for every drawing, in points. */
const LINE = 1.7;

type Props = {
  /** 0.05 to 0.08. */
  opacity?: number;
  /** Draw the print as if this box started this many points lower (so two boxes, one above the other, share one print). */
  from?: number;
};

/** Put it first inside a butter box (that box needs overflow hidden). It fills the box and ignores touches. */
export const BrioPattern = memo(function BrioPattern({ opacity = PATTERN_OPACITY, from = 0 }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drawn = useMemo(() => (size.w ? items(size.w, size.h + from) : []), [size.w, size.h, from]);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        // Only a real change redraws it (a few points more or less is the same print).
        setSize((s) => (Math.abs(s.w - width) < 2 && Math.abs(s.h - height) < 2 ? s : { w: Math.round(width), h: Math.round(height) }));
      }}
      shouldRasterizeIOS
      renderToHardwareTextureAndroid
      testID="brio-pattern">
      {drawn.length > 0 && (
        <Svg width={size.w} height={size.h + from} opacity={opacity} style={{ marginTop: -from }}>
          {drawn.map((it) => (
            <G key={it.key} transform={`translate(${it.x - it.size / 2} ${it.y - it.size / 2}) rotate(${it.turn} ${it.size / 2} ${it.size / 2}) scale(${it.size / 24})`} stroke={color.ink} strokeWidth={LINE * (24 / it.size)} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <Path d={DOODLES[it.name].d} />
            </G>
          ))}
        </Svg>
      )}
    </View>
  );
});
