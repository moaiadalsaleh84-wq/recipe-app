import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from './Text';
import { display, roles } from '../theme';

/**
 * Brio's wordmark: "bri" in Bricolage ExtraBold, then an "o" drawn as a butter-yellow ball with a darker edge and a
 * little white glint (the same sticker look as everything else). Used on the splash screen and the welcome screen.
 * `size` is the letter height in points.
 */
export function Wordmark({ size = 48, color = roles.ink, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const ball = Math.round(size * 0.6);
  return (
    <View style={[styles.row, style]} accessible accessibilityRole="header" accessibilityLabel="Brio" testID="wordmark">
      <Text accessible={false} importantForAccessibility="no" maxFontSizeMultiplier={1} style={[display, { fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: -size * 0.045, color }]}>
        bri
      </Text>
      {/* Sits on the baseline, a little taller than the x-height. */}
      <Svg width={ball} height={ball} viewBox="0 0 100 100" style={{ marginLeft: size * 0.05, marginBottom: Math.round(size * 0.245) }}>
        <Circle cx={50} cy={50} r={50} fill={roles.butterEdge} />
        <Circle cx={47} cy={47} r={47} fill={roles.butter} />
        <Circle cx={30} cy={29} r={8} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
});
