import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EASE_OUT, springs } from '../motion';
import { useTheme, radii } from '../theme';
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
export function Popover({ visible, onClose, style, children }: { visible: boolean; onClose: () => void; style: StyleProp<ViewStyle>; children: ReactNode }) {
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
      <Animated.View style={[style, { transformOrigin: 'top right' }, menu]}>{children}</Animated.View>
    </Modal>
  );
}

/**
 * A small floating menu anchored near the top right of the screen (the + menu, sort options).
 * Tapping outside closes it.
 */
export function Menu({ visible, onClose, rows, top = 64, label }: { visible: boolean; onClose: () => void; rows: MenuRow[]; top?: number; label: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Popover visible={visible} onClose={onClose} style={[styles.menu, { top: insets.top + top }]}>
      <Lift radius={20}>
        <View style={[styles.menuFace, { backgroundColor: t.colors.elevated, ...t.chunky.card }]} accessibilityRole="menu" accessibilityLabel={label}>
          {rows.map((r, i) => (
            <PressableScale
              key={r.label}
              onPress={r.onPress}
              accessibilityLabel={r.label}
              accessibilityRole="menuitem"
              aria-selected={r.selected}
              style={[styles.row, i > 0 && { borderTopWidth: 1.5, borderTopColor: t.colors.separator }]}
              scaleTo={0.98}
            >
              {r.icon && (
                <View style={[styles.icon, { backgroundColor: t.colors.tintSoft }]}>
                  <Icon name={r.icon} size={18} color={t.colors.tint} />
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

const styles = StyleSheet.create({
  menu: { position: 'absolute', right: 16, width: 300, maxWidth: '92%' },
  menuFace: { borderRadius: radii.button, overflow: 'hidden', borderCurve: 'continuous' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  icon: { width: 40, height: 40, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
});
