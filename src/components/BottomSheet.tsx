import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, useBottomSheetSpringConfigs, type BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import { ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { night } from '../theme';

type Props = {
  visible: boolean;
  /** Called once the sheet has finished sliding away. */
  onClose: () => void;
  /** Gets `close` (= onClose: the parent hides the sheet, which slides it away), for buttons inside. */
  children: (close: () => void) => ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * A sheet that slides up from the bottom (@gorhom/bottom-sheet): sized to its content, dragged
 * down or flicked to close, tap outside to close. The drag follows the finger on the UI thread and
 * hands its speed to the closing spring. Reduce Motion: the system setting is respected.
 */
export function BottomSheet({ visible, onClose, children, style, accessibilityLabel }: Props) {
  const ref = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();
  // Sheet spring: ~300 ms, a little give, no bounce past the top.
  const animationConfigs = useBottomSheetSpringConfigs({ duration: 320, dampingRatio: 0.9, overshootClamping: true, reduceMotion: ReduceMotion.System });
  useEffect(() => {
    if (visible) ref.current?.present();
    else ref.current?.dismiss();
  }, [visible]);
  const backdrop = useCallback((p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" opacity={0.6} />, []);
  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      enableDynamicSizing
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: night.card, borderRadius: 24 }}
      handleIndicatorStyle={{ backgroundColor: night.tertiary, width: 40 }}
      accessibilityLabel={accessibilityLabel}
    >
      <BottomSheetScrollView contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }, style]}>{children(onClose)}</BottomSheetScrollView>
    </BottomSheetModal>
  );
}
