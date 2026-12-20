/**
 * Dims everything but the thing to tap, rings it in butter, and adds the touch point and the yellow label
 * (design-handoff/source/onb.js). It never catches touches: they go through to what's underneath.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { color, type } from '../../../theme/brio';
import { Text } from '../../Text';

export type Spot = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius; left out for an oval. */
  r?: number;
  touch?: { x: number; y: number };
  tip: { text: string; side: 'above' | 'below' | 'left'; offset?: number };
};

function hole({ x, y, w, h, r }: Spot) {
  if (r === undefined) return `M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0Z`;
  const c = Math.min(r, w / 2, h / 2);
  return `M${x + c} ${y}h${w - 2 * c}a${c} ${c} 0 0 1 ${c} ${c}v${h - 2 * c}a${c} ${c} 0 0 1 ${-c} ${c}h${-(w - 2 * c)}a${c} ${c} 0 0 1 ${-c} ${-c}v${-(h - 2 * c)}a${c} ${c} 0 0 1 ${c} ${-c}Z`;
}

/** How far outside the hole the butter ring runs. */
const OUT = 8;

export function Spotlight({ spot, width, height }: { spot: Spot; width: number; height: number }) {
  const { x, y, w, h, r, touch, tip } = spot;
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Svg width={width} height={height}>
        <Path d={`M0 0H${width}V${height}H0Z${hole(spot)}`} fill="rgba(0,0,0,0.62)" fillRule="evenodd" />
        {r === undefined ? (
          <Ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2 + OUT} ry={h / 2 + OUT} fill="none" stroke={color.butter} strokeWidth={2.5} />
        ) : (
          <Rect x={x - OUT} y={y - OUT} width={w + 2 * OUT} height={h + 2 * OUT} rx={Math.min(r + OUT, (h + 2 * OUT) / 2)} fill="none" stroke={color.butter} strokeWidth={2.5} />
        )}
      </Svg>
      {touch && <View style={[styles.touch, { left: touch.x - 23, top: touch.y - 23 }]} />}
      <Tip key={tip.text} spot={spot} width={width} />
    </View>
  );
}

function Tip({ spot, width }: { spot: Spot; width: number }) {
  const { x, y, w, h, tip } = spot;
  // Its own width decides where it goes, so it shows once that is known.
  const [own, setOwn] = useState(0);
  const cx = x + w / 2;
  const left = tip.side === 'left' ? x - own - 18 : Math.max(14, Math.min(width - 14 - own, cx - own / 2 + (tip.offset ?? 0)));
  const top = tip.side === 'above' ? y - 58 : tip.side === 'below' ? y + h + 18 : y + h / 2 - 20;
  return (
    <View style={[styles.tip, { left, top, opacity: own ? 1 : 0 }]} onLayout={(e) => setOwn(e.nativeEvent.layout.width)}>
      <Text numberOfLines={1} style={styles.tipText}>
        {tip.text}
      </Text>
      <View style={[styles.arrow, tip.side === 'above' && { bottom: -5, left: cx - left - 6 }, tip.side === 'below' && { top: -5, left: cx - left - 6 }, tip.side === 'left' && { right: -5, top: 14 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { pointerEvents: 'none' },
  touch: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.55)',
    boxShadow: '0px 0px 0px 2px #fff, 0px 0px 0px 14px rgba(255,255,255,0.16), 0px 0px 0px 28px rgba(255,255,255,0.07)',
  },
  tip: { position: 'absolute', height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: color.butter, justifyContent: 'center', boxShadow: '0px 8px 20px -6px rgba(0,0,0,0.5)' },
  tipText: { ...type.button, fontSize: 17, lineHeight: 22, color: color.ink },
  arrow: { position: 'absolute', width: 12, height: 12, borderRadius: 2, backgroundColor: color.butter, transform: [{ rotate: '45deg' }] },
});
