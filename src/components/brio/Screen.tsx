import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Image, Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarSpace } from '../../navigation/tabs';
import { color, margin } from '../../theme/brio';
import { LinearGradient } from 'expo-linear-gradient';

/** paper: most pages. butter: "today / now", with a faint paper grain. ink: the black moments. */
export type Tone = 'paper' | 'butter' | 'ink';

/** How much a parent has shrunk the page (onboarding on a small screen): the keyboard's height is measured outside it. */
export const ScreenScale = createContext(1);

const BG = { paper: color.paper, butter: color.butter, ink: color.ink } as const;

type Props = {
  children: ReactNode;
  tone?: Tone;
  /** Stays at the top, under the status bar (back button, progress). */
  header?: ReactNode;
  /** Stays at the bottom, clear of the home indicator (the main button). */
  footer?: ReactNode;
  /** False for a page laid out to fit the screen. */
  scroll?: boolean;
  /** A tab's page: leave room under the content for the floating tab bar. */
  tabs?: boolean;
  /** Change it to start at the top again (another step of the same screen). */
  page?: string;
};

/** Every Brio screen: safe at the top and bottom, 16 at the sides, the right status bar for its color. */
export function Screen({ children, tone = 'paper', header, footer, scroll = true, tabs, page }: Props) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const keyboard = useKeyboard();
  const scale = useContext(ScreenScale);
  const typing = keyboard > 0;
  // Only a page taller than its space gets the fades.
  const [room, setRoom] = useState(0);
  const [height, setHeight] = useState(0);
  const below = tabs ? tabSpace : footer ? 16 : insets.bottom + 16;
  return (
    <View style={[styles.fill, { backgroundColor: BG[tone], paddingTop: insets.top, paddingBottom: keyboard / scale }]}>
      {tone === 'butter' && <Grain />}
      <StatusBar style={tone === 'ink' ? 'light' : 'dark'} />
      {header && <View style={styles.header}>{header}</View>}
      <View style={styles.fill}>
      {scroll ? (
        <ScrollView key={page} style={styles.fill} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setHeight(h)} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: below }]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.content, !footer && { paddingBottom: tabs ? tabSpace : insets.bottom }]}>{children}</View>
      )}
      {/* A screen too tall for a small phone fades away at the edges instead of being sliced off. */}
      {scroll && !tabs && height > room + 1 && (
        <>
          <LinearGradient colors={[BG[tone], `${BG[tone]}00`]} style={[styles.fade, styles.fadeTop]} />
          <LinearGradient colors={[`${BG[tone]}00`, BG[tone]]} style={[styles.fade, styles.fadeBottom]} />
        </>
      )}
      </View>
      {footer && <View style={[styles.footer, { paddingBottom: typing ? 14 : Math.max(insets.bottom + 6, margin) }]}>{footer}</View>}
    </View>
  );
}

/** The height of the iPhone's keyboard, 0 when it's down. The footer then sits right on it. */
function useKeyboard() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => {
      Keyboard.scheduleLayoutAnimation(e);
      setHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardWillHide', (e) => {
      Keyboard.scheduleLayoutAnimation(e);
      setHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** The printed grain of butter surfaces. Put it first inside any butter-colored box (that box needs overflow hidden). */
export function Grain() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={require('../../../assets/brio/grain.png')} resizeMode="repeat" style={styles.grain} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, height: 20, pointerEvents: 'none' },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  header: { minHeight: 52, justifyContent: 'center', paddingHorizontal: margin },
  content: { paddingHorizontal: margin },
  footer: { paddingHorizontal: margin, paddingTop: 8, gap: 12 },
  grain: { width: '100%', height: '100%', opacity: 0.16 },
});
