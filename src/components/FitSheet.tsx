import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, View, useWindowDimensions, type HostInstance, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scrim, useTheme } from '../theme';
import { color } from '../theme/brio';

/** A sheet is never taller than this much of the screen; past it, the middle scrolls. */
const MAX_SHARE = 0.9;

/** Will this many rows (about `row` pt each) outgrow a sheet? Known before the first frame (see `tall`). */
export function useTooTall(rows: number, row: number, rest = 190) {
  const { height, fontScale } = useWindowDimensions();
  return rows * row * Math.min(Math.max(1, fontScale || 1), 1.3) + rest > height * MAX_SHARE - 34;
}

type Part = 'header' | 'body' | 'footer';

type Props = {
  children: ReactNode;
  /** Stays put above the content (a title bar). */
  header?: ReactNode;
  /** Stays put below the content (the main button). */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  footerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  /**
   * A long list that won't fit: full height from its first frame, and it scrolls. (Without this it opened at
   * the list's own height, then opened a second time at the screen's: two sheets, one over the other.)
   */
  tall?: boolean;
};

/**
 * What goes inside a native sheet that is exactly as tall as its content (with `fitSheet` in
 * app/_layout). Content that fits is plain views, with no scroll view at all; only content taller than
 * 90% of the screen goes in one, with its height set in points.
 *
 * Why so careful: on iOS react-native-screens looks for a scroll view by following the FIRST native
 * child all the way down, and moves and resizes the one it finds to the whole sheet. That left sheets
 * blank, with the title at the bottom or the rows missing. (A header with a zIndex doesn't help: it is
 * mounted last, which makes the scroll view first.) So the first child here is always an empty view.
 */
/** The browser (and Android) have no native sheet: the same content sits at the bottom of a dimmed page, under rounded corners and a grabber. */
function OnPage({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: scrim, paddingTop: insets.top + 12 }}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={{ backgroundColor: t.c.bg, borderTopLeftRadius: t.radii.sheet, borderTopRightRadius: t.radii.sheet, overflow: 'hidden', borderCurve: 'continuous' }}>
        <View style={{ position: 'absolute', top: 8, alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.line, zIndex: 1 }} pointerEvents="none" />
        {children}
      </View>
    </View>
  );
}

export function FitSheet(props: Props) {
  return Platform.OS === 'ios' ? <FitSheetBody {...props} /> : <OnPage><FitSheetBody {...props} /></OnPage>;
}

function FitSheetBody({ children, header, footer, contentStyle, footerStyle, testID, tall = false }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const ios = Platform.OS === 'ios';
  // iOS adds the home indicator's space under a sheet's own height; elsewhere we leave it ourselves.
  const bottom = (ios ? 0 : insets.bottom) + 16;
  const most = Math.floor(height * MAX_SHARE) - (ios ? insets.bottom : 0);

  const [size, setSize] = useState({ header: 0, body: 0, footer: 0 });
  const measured = useCallback((part: Part, h: number) => setSize((s) => (Math.abs(s[part] - h) < 0.5 ? s : { ...s, [part]: h })), []);
  const onLayout = (part: Part) => (e: LayoutChangeEvent) => measured(part, e.nativeEvent.layout.height);
  const headerRef = useRef<HostInstance>(null);
  const bodyRef = useRef<HostInstance>(null);
  const footerRef = useRef<HostInstance>(null);
  // Measured before the first frame is shown, so the sheet opens at its real height.
  useLayoutEffect(() => {
    headerRef.current?.measure((_x, _y, _w, h) => measured('header', h));
    bodyRef.current?.measure((_x, _y, _w, h) => measured('body', h));
    footerRef.current?.measure((_x, _y, _w, h) => measured('footer', h));
  }, [measured]);

  const tooTall = size.header + size.body + size.footer > most;
  // Once it scrolls it stays that way: swapping back would reset what you're typing.
  const [scrolls, setScrolls] = useState(false);
  if (tooTall && !scrolls) setScrolls(true);

  const body = (
    <View ref={bodyRef} onLayout={onLayout('body')} collapsable={false} style={[{ paddingHorizontal: 20, paddingBottom: footer ? 16 : bottom }, contentStyle]}>
      {children}
    </View>
  );
  if (tall) {
    return (
      <View collapsable={false} style={{ height: most, backgroundColor: t.c.bg }} testID={testID ?? 'fit-sheet'}>
        {/* Keep this first (see above). */}
        <View collapsable={false} pointerEvents="none" style={{ height: 0 }} />
        {header ? <View collapsable={false}>{header}</View> : null}
        <View collapsable={false} style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
            <View style={[{ paddingHorizontal: 20, paddingBottom: footer ? 16 : bottom }, contentStyle]}>{children}</View>
          </ScrollView>
        </View>
        {footer ? (
          <View collapsable={false} style={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom }, footerStyle]}>
            {footer}
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View collapsable={false} style={{ backgroundColor: t.c.bg }} testID={testID ?? 'fit-sheet'}>
      {/* Keep this first (see above). */}
      <View collapsable={false} pointerEvents="none" style={{ height: 0 }} />
      {header ? (
        <View ref={headerRef} onLayout={onLayout('header')} collapsable={false}>
          {header}
        </View>
      ) : null}
      {scrolls ? (
        <View collapsable={false} style={{ height: Math.min(size.body, Math.max(120, most - size.header - size.footer)) }}>
          <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
            {body}
          </ScrollView>
        </View>
      ) : (
        body
      )}
      {footer ? (
        <View ref={footerRef} onLayout={onLayout('footer')} collapsable={false} style={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom }, footerStyle]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}
