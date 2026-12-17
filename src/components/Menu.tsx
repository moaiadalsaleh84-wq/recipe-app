import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EASE_OUT, springs } from '../motion';
import { floating, useTheme, radii } from '../theme';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './ui/PressableScale';
import { Lift } from './pop/Lift';

export type MenuRow = {
  label: string;
  hint?: string;
  icon?: IconName;
  /** Shows a check: the current choice (e.g. the sort order). */
  selected?: boolean;
  onPress: () => void;
};

/**
 * The shell every popover menu uses: a see-through Modal with a dimmed backdrop and the menu
 * anchored at its button's corner. Opening, the backdrop fades in and the menu grows from 94% out of
 * that corner with a spring; closing plays it back (faster), then the Modal goes. Tapping outside
 * closes it. Reduce Motion: fades only.
 */
export function Popover({ visible, onClose, style, origin = 'top right', children }: { origin?: string; visible: boolean; onClose: () => void; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  // Stays mounted while it closes.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);
  const p = useSharedValue(0);
  useEffect(() => {
    if (!shown) return;
    if (visible) p.set(reduce ? withTiming(1, { duration: 150 }) : withSpring(1, springs.sheet));
    else
      p.set(
        withTiming(0, { duration: reduce ? 120 : 140, easing: EASE_OUT }, (done) => {
          if (done) scheduleOnRN(setShown, false);
        }),
      );
  }, [visible, shown, reduce, p]);
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.get())) }));
  const menu = useAnimatedStyle(() => {
    const v = p.get();
    return { opacity: Math.min(1, Math.max(0, v * 1.4)), transform: reduce ? [] : [{ translateY: (1 - v) * -6 }, { scale: 0.94 + 0.06 * v }] };
  });
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.scrim }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View style={[style, { transformOrigin: origin }, menu]}>{children}</Animated.View>
    </Modal>
  );
}

/**
 * A small floating menu anchored near the top right of the screen (the + menu, sort options).
 * With `at`, it opens there instead (a card you press and hold), kept on the screen. Tapping outside closes it.
 */
export function Menu({ visible, onClose, rows, top = 64, at, label }: { at?: { x: number; y: number } | null; visible: boolean; onClose: () => void; rows: MenuRow[]; top?: number; label: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // It closes where it opened, so the last spot is kept.
  const [spot, setSpot] = useState(at);
  if (at && at !== spot) setSpot(at);
  const place = spot
    ? { width: CARD_MENU, right: undefined, left: Math.max(16, Math.min(spot.x, width - CARD_MENU - 16)), top: Math.max(insets.top + 8, Math.min(spot.y, height - insets.bottom - 8 - rows.length * 50 - 12)) }
    : { top: insets.top + top };
  return (
    <Popover visible={visible} onClose={onClose} origin={spot ? 'top left' : undefined} style={[styles.menu, place]}>
      <Lift radius={20}>
        <View style={[styles.menuFace, floating]} accessibilityRole="menu" accessibilityLabel={label}>
          {rows.map((r, i) => (
            <PressableScale
              key={r.label}
              onPress={r.onPress}
              accessibilityLabel={r.label}
              accessibilityRole="menuitem"
              aria-selected={r.selected}
              style={styles.row}
            >
              {r.icon && (
                <View style={styles.icon}>
                  <Icon name={r.icon} size={20} color={t.colors.tint} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[t.type.headline, { color: t.colors.label }]}>{r.label}</Text>
                {r.hint && <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{r.hint}</Text>}
              </View>
              {r.selected && <Icon name="check" size={16} color={t.colors.tint} weight="bold" />}
            </PressableScale>
          ))}
        </View>
      </Lift>
    </Popover>
  );
}

/** The width of a card's menu. */
const CARD_MENU = 240;

const styles = StyleSheet.create({
  menu: { position: 'absolute', right: 16, width: 300, maxWidth: '92%' },
  menuFace: { borderRadius: radii.menu, paddingVertical: 6, borderCurve: 'continuous' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 50 },
  icon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
});
