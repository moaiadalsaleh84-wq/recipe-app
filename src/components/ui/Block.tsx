import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radii, roles } from '../../theme';

/**
 * A solid colour block (Round 7, Bold Pop): orange, butter, basil or ink, on a darker edge about 6 pt thick. It replaces the
 * white card where a screen has one big thing (Tonight, a recipe's photo, Dinner's served). Photos sit inside it
 * with rounded corners; words on it are `on`.
 */
export type BlockColor = 'orange' | 'butter' | 'basil' | 'ink';
export const BLOCKS: Record<BlockColor, { face: string; edge: string; on: string }> = {
  orange: { face: roles.brand, edge: roles.brandPressed, on: roles.onBrand },
  butter: { face: roles.butter, edge: roles.butterEdge, on: roles.ink },
  basil: { face: roles.success, edge: roles.successEdge, on: roles.onBrand },
  ink: { face: roles.ink, edge: '#000000', on: roles.onBrand },
};
const EDGE = 6;

export function Block({ color, radius = radii.sheet - 4, style, children }: { color: BlockColor; radius?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const b = BLOCKS[color];
  return (
    <View style={[styles.edge, { backgroundColor: b.edge, borderRadius: radius }]}>
      <View style={[styles.face, { backgroundColor: b.face, borderRadius: radius }, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { borderCurve: 'continuous' },
  face: { marginBottom: EDGE, borderCurve: 'continuous', overflow: 'hidden' },
});
