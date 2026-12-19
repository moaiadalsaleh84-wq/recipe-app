import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarSpace } from '../../navigation/tabs';
import { color, margin } from '../../theme/brio';

/** paper: most pages. butter: "today / now", with a faint paper grain. ink: the black moments. */
export type Tone = 'paper' | 'butter' | 'ink';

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
};

/** Every Brio screen: safe at the top and bottom, 16 at the sides, the right status bar for its color. */
export function Screen({ children, tone = 'paper', header, footer, scroll = true, tabs }: Props) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const below = tabs ? tabSpace : footer ? 16 : insets.bottom + 16;
  return (
    <View style={[styles.fill, { backgroundColor: BG[tone], paddingTop: insets.top }]}>
      {tone === 'butter' && <Grain />}
      <StatusBar style={tone === 'ink' ? 'light' : 'dark'} />
      {header && <View style={styles.header}>{header}</View>}
      {scroll ? (
        <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: below }]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.content, !footer && { paddingBottom: tabs ? tabSpace : insets.bottom }]}>{children}</View>
      )}
      {footer && <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 6, margin) }]}>{footer}</View>}
    </View>
  );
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
  header: { minHeight: 52, justifyContent: 'center', paddingHorizontal: margin },
  content: { paddingHorizontal: margin },
  footer: { paddingHorizontal: margin, paddingTop: 8, gap: 12 },
  grain: { width: '100%', height: '100%', opacity: 0.16 },
});
