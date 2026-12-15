/**
 * The inside of a native sheet that is exactly as tall as what's in it, so a button is never cut off
 * at the bottom (the sheet's screen uses `sheetAllowedDetents: 'fitToContents'`, see _layout).
 *
 *   <FitSheet header={<PageHeader … />} footer={<Button … />}>…</FitSheet>
 *
 * Too much for the phone (a long list, big text)? The sheet stops just under the status bar and the
 * middle part scrolls; the header and the footer always stay in view.
 *
 * Nothing in here may use flex: 1 up and down: the height comes from the content.
 */
import type { ReactNode } from 'react';
import { Platform, ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

/** Room kept free above the tallest sheet. */
const ABOVE = 32;

type Props = {
  children: ReactNode;
  /** Stays at the top. */
  header?: ReactNode;
  /** Stays at the bottom (the main button). */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  footerStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

export function FitSheet({ children, header, footer, contentStyle, footerStyle, testID }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // iOS adds the home indicator's space under a sheet's own height; elsewhere we leave it ourselves.
  const bottom = (Platform.OS === 'ios' ? 0 : insets.bottom) + 16;
  return (
    <View style={{ maxHeight: height - insets.top - insets.bottom - ABOVE, backgroundColor: t.colors.groupedBackground }} testID={testID ?? 'fit-sheet'}>
      {header}
      {/* As tall as its content; it only shrinks (and scrolls) when the sheet can't get any taller. */}
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: footer ? 16 : bottom }, contentStyle]}
      >
        {children}
      </ScrollView>
      {footer ? <View style={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom }, footerStyle]}>{footer}</View> : null}
    </View>
  );
}
