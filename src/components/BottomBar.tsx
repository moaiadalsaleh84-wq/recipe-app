import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { floatShadow, layout, onButter, roles, space } from '../theme';

/**
 * The bar's height, for the content above it:
 *   const bar = useBottomBar();
 *   <ScrollView contentContainerStyle={{ paddingBottom: bar.space }}>…</ScrollView>
 *   <BottomBar bar={bar}>…</BottomBar>
 * `space` is the bar plus 24, so the last line always stops above it.
 */
export function useBottomBar() {
  const insets = useSafeAreaInsets();
  // A good guess for the first frame (one button), then the real height.
  const [height, setHeight] = useState(layout.button + space.x3 * 2 + insets.bottom);
  return { height, space: height + space.x6, setHeight };
}

type Props = {
  children: ReactNode;
  bar: ReturnType<typeof useBottomBar>;
  /** Buttons side by side (default) or stacked. */
  direction?: 'row' | 'column';
  /** Nothing scrolls under it: the page's own color, no shadow. */
  flat?: boolean;
  /** On the butter background (Cook mode). */
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** The main actions of a page, at the bottom on solid page colour (nothing shows through it), clear of the home indicator. */
export function BottomBar({ children, bar, direction = 'row', flat = false, dark = false, style, testID }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      onLayout={(e) => bar.setHeight(Math.round(e.nativeEvent.layout.height))}
      style={[styles.bar, !flat && !dark && floatShadow, { flexDirection: direction, alignItems: direction === 'row' ? 'center' : 'stretch', paddingBottom: insets.bottom + space.x3 }, style]}
    >
      {flat ? null : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, styles.tint, dark && styles.tintDark]} />
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: space.x3, paddingHorizontal: layout.screen, paddingTop: space.x3 },
  tint: { backgroundColor: roles.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: roles.hairline },
  tintDark: { backgroundColor: roles.butter, borderTopColor: onButter.hairline },
});
