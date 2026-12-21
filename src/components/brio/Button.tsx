import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { usePress } from '../../motion';
import { color, radius, type } from '../../theme/brio';
import { Text } from '../Text';

/** danger: deletes something. black: the main action. outline: the second one. butter: the main action on a black screen. onButter: the second one on a butter page. */
export type ButtonKind = 'black' | 'outline' | 'butter' | 'onButter' | 'danger';

const KINDS = {
  black: { face: color.ink, lip: '#3A3A3A', text: color.paper, border: undefined },
  outline: { face: color.paper, lip: color.ink, text: color.ink, border: color.ink },
  butter: { face: color.butter, lip: '#B98F00', text: color.ink, border: undefined },
  onButter: { face: color.butter, lip: color.ink, text: color.ink, border: color.ink },
  danger: { face: '#C4210C', lip: color.ink, text: color.paper, border: undefined },
} as const;
const OFF = '#D9D6CF';
/** How far the face drops onto its lip when pressed. */
const LIP = 2;

type Props = {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  small?: boolean;
  /** Less space at the sides, for two buttons in a row on a small phone. */
  tight?: boolean;
  disabled?: boolean;
  /** No tap of its own: for a button that presses a stamp, so the stamp's thump is the only one felt. */
  silent?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ label, onPress, kind = 'black', small, tight, disabled, silent, style, testID }: Props) {
  const press = usePress({ scale: 1, drop: LIP });
  const k = KINDS[kind];
  const shape: ViewStyle = { borderRadius: small ? radius.buttonSmall : radius.button, borderCurve: 'continuous' };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        if (!silent) haptics.soft('tap');
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={style}>
      <Animated.View style={press.style}>
        {!disabled && <View style={[styles.lip, shape, { backgroundColor: k.lip }, !k.border && styles.shadow]} />}
        <Animated.View
          style={[
            styles.face,
            shape,
            { minHeight: small ? 44 : 56, backgroundColor: disabled ? OFF : k.face },
            !disabled && k.border ? { borderWidth: 2, borderColor: k.border } : null,
            !disabled && kind === 'black' && styles.shine,
            tight && { paddingHorizontal: 10 },
            press.faceStyle,
          ]}>
          <Text numberOfLines={1} style={[small ? type.buttonSmall : type.button, { color: disabled ? color.paper : k.text }]}>
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lip: { position: 'absolute', left: 0, right: 0, top: LIP, bottom: -LIP },
  shadow: { boxShadow: '0px 12px 22px -12px rgba(0,0,0,0.5)' },
  shine: { boxShadow: 'inset 0px 1.5px 0px rgba(255,255,255,0.28)' },
  face: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
});
