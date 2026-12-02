/**
 * The fox's tap bubbles, drawn at the root of the app (above every screen and card), so a bubble
 * is never clipped by the card or list the fox sits in. A tapped fox measures where he is and
 * calls `sayFromFox`; the bubble appears above him (below him near the top of the screen) with its
 * tail pointing at him, pops in, types its words, and goes after ~2.4 s. A new tap replaces it.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { SpeechBubble } from '../night';

type Spot = { x: number; y: number; w: number; h: number };
type Bubble = Spot & { id: number; text: string };

let show: ((b: Bubble) => void) | null = null;
let seq = 0;

/** Shows `text` in a bubble pointing at the fox at `spot` (window coordinates). */
export function sayFromFox(spot: Spot, text: string) {
  seq += 1;
  show?.({ ...spot, text, id: seq });
}

const SHOW_MS = 2400;
const GAP = 6;
const MARGIN = 16;

/** Mount once, at the root, after the screens. */
export function FoxBubbleHost() {
  const { width: screenW } = useWindowDimensions();
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [size, setSize] = useState<{ id: number; w: number; h: number } | null>(null);
  useEffect(() => {
    show = setBubble;
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => {
    if (!bubble) return;
    const id = setTimeout(() => setBubble(null), SHOW_MS);
    return () => clearTimeout(id);
  }, [bubble]);
  if (!bubble) return null;
  const measured = size?.id === bubble.id ? size : null;
  const bw = measured?.w ?? 0;
  const bh = measured?.h ?? 0;
  const cx = bubble.x + bubble.w / 2;
  // Above his head, unless he's near the top of the screen.
  const above = bubble.y > 140;
  const left = Math.max(MARGIN, Math.min(screenW - MARGIN - bw, cx - bw / 2));
  const top = above ? bubble.y - bh - GAP : bubble.y + bubble.h + GAP;
  const tailAt = Math.max(22, Math.min(bw - 22, cx - left));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        key={bubble.id}
        exiting={FadeOut.duration(160)}
        onLayout={(e) => setSize({ id: bubble.id, w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={[styles.spot, { left, top, opacity: measured ? 1 : 0, maxWidth: Math.min(260, screenW - MARGIN * 2) }]}
        testID="fox-tap-bubble"
      >
        <SpeechBubble tail={above ? 'down' : 'up'} tailAt={tailAt} center>
          {bubble.text}
        </SpeechBubble>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', zIndex: 200 },
});
