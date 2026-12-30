/**
 * Brio's signature pattern: a very faint print for butter surfaces only, drawn in ink at 5 to 8% (default 6.5%) so text
 * on top always reads. Three looks:
 *   stamps  – outlines of our round "cooked" stamps, different sizes and turns
 *   doodles – tiny kitchen line drawings (whisk, egg, chili, fork, spoon, pan, leaf), one line weight
 *   mix     – mostly doodles, now and then a stamp
 * The same density on every phone: one cell is 62 points, wherever the surface starts, and each cell's drawing is fixed
 * (it depends only on its place), so a wider phone just shows more of the same print. It is drawn once (one SVG,
 * memoized by size) and the layer is cached as a bitmap, so it costs nothing while scrolling.
 */
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { color } from '../../theme/brio';

export type PatternLook = 'stamps' | 'doodles' | 'mix';

const CELL = 62;
/** Ink at 5 to 8%. */
const OPACITY = 0.065;
const LINE = 1.7;

/** The doodles, each drawn in a 24 × 24 box, lines only. */
const DOODLES = {
  whisk: 'M12 22V15M12 15C6 15 6 3 12 3C18 3 18 15 12 15M12 15C9 12.5 9 5.5 12 3M12 15C15 12.5 15 5.5 12 3',
  egg: 'M12 2C7.5 2 4 9.5 4 14a8 8 0 0 0 16 0C20 9.5 16.5 2 12 2ZM8.5 13a3.8 3.8 0 0 1 2-3.4',
  chili: 'M8 6.5C12 5 16.5 7 16.5 11.5C16.5 16.5 11.5 20.5 4.5 21C9.5 18.5 11 14.5 10 10.5C9.6 8.8 8.3 8 8 6.5ZM8 6.5L7 3.5M5.5 3.2H9',
  fork: 'M8 2v5a4 4 0 0 0 8 0V2M12 2v9M12 11v11',
  spoon: 'M12 1.5c-3 0-4.2 2.6-4.2 5s1.2 5 4.2 5s4.2-2.6 4.2-5s-1.200-5-4.200-5ZM12 11.500V22.500',
  pan: 'M2.5 9.5h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3ZM16.500 11.500H22M8 5.500c0-1.500 1.500-1.500 1.500-3M12.500 5.500c0-1.500 1.500-1.500 1.500-3',
  leaf: 'M4.500 19.500C4.500 10 10.500 4 20 4C20 13.500 14.500 19.500 4.500 19.500ZM4.500 19.500L14 10',
} as const;
const DOODLE_NAMES = Object.keys(DOODLES) as (keyof typeof DOODLES)[];

/** A small repeatable random number from a place, so the same cell always holds the same drawing. */
function rand(col: number, row: number, salt: number) {
  let h = Math.imul(col + 7919, 374761393) ^ Math.imul(row + 104729, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Item = { key: string; x: number; y: number; size: number; turn: number; kind: 'stamp' | keyof typeof DOODLES };

function items(look: PatternLook, width: number, height: number): Item[] {
  const out: Item[] = [];
  const cols = Math.ceil(width / CELL) + 1;
  const rows = Math.ceil(height / CELL) + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Every other row is shifted half a cell, so it never lines up like a grid.
      const x = c * CELL + (r % 2 ? CELL / 2 : 0) + (rand(c, r, 1) - 0.5) * 16;
      const y = r * CELL + (rand(c, r, 2) - 0.5) * 16;
      const turn = (rand(c, r, 3) - 0.5) * 70;
      const stamp = look === 'stamps' || (look === 'mix' && rand(c, r, 4) < 0.22);
      const kind = stamp ? 'stamp' : DOODLE_NAMES[Math.floor(rand(c, r, 5) * DOODLE_NAMES.length)];
      const size = stamp ? 26 + rand(c, r, 6) * 20 : 24 + rand(c, r, 6) * 8;
      out.push({ key: `${c}-${r}`, x, y, size, turn, kind });
    }
  }
  return out;
}

/** A stamp's outline in a 24 × 24 box: the outer ring, an inner dashed ring, a little star in the middle. */
function StampOutline() {
  return (
    <>
      <Circle cx={12} cy={12} r={11} />
      <Circle cx={12} cy={12} r={8} strokeDasharray="1.6 2" />
      <Path d="M12 8.600V15.400M9.050 10.300L14.950 13.700M14.950 10.300L9.050 13.700" />
    </>
  );
}

type Props = {
  look: PatternLook;
  /** 0.05 to 0.08. */
  opacity?: number;
};

/** Put it first inside a butter box (that box needs overflow hidden). It fills the box and ignores touches. */
export const BrioPattern = memo(function BrioPattern({ look, opacity = OPACITY }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drawn = useMemo(() => (size.w ? items(look, size.w, size.h) : []), [look, size.w, size.h]);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        // Only a real change redraws it (and a few points more or less is the same print).
        setSize((s) => (Math.abs(s.w - width) < 2 && Math.abs(s.h - height) < 2 ? s : { w: Math.round(width), h: Math.round(height) }));
      }}
      shouldRasterizeIOS
      renderToHardwareTextureAndroid
      testID="brio-pattern">
      {drawn.length > 0 && (
        <Svg width={size.w} height={size.h} opacity={opacity}>
          {drawn.map((it) => (
            <G key={it.key} transform={`translate(${it.x - it.size / 2} ${it.y - it.size / 2}) rotate(${it.turn} ${it.size / 2} ${it.size / 2}) scale(${it.size / 24})`} stroke={color.ink} strokeWidth={LINE * (24 / it.size)} fill="none" strokeLinecap="round" strokeLinejoin="round">
              {it.kind === 'stamp' ? <StampOutline /> : <Path d={DOODLES[it.kind]} />}
            </G>
          ))}
        </Svg>
      )}
    </View>
  );
});
