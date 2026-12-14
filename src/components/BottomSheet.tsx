import GorhomSheet, { BottomSheetBackdrop, BottomSheetScrollView, useBottomSheetSpringConfigs, type BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, type StyleProp, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { springs } from '../motion';
import { night, radii } from '../theme';

type Props = {
  visible: boolean;
  /** Called once the sheet has finished sliding away. */
  onClose: () => void;
  /** Gets `close` (slides the sheet away, then calls onClose), for buttons inside. */
  children: (close: () => void) => ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * A sheet that slides up from the bottom (@gorhom/bottom-sheet): sized to its content, dragged
 * down or flicked to close, tap outside to close. The drag follows the finger on the UI thread and
 * hands its speed to the closing spring. Reduce Motion: the system setting is respected.
 *
 * It sits in a see-through Modal (above everything, tab bar included) rather than the library's
 * own portal: the portal never drew the sheet's content here, so sheets didn't open at all.
 */
export function BottomSheet({ visible, onClose, children, style, accessibilityLabel }: Props) {
  const ref = useRef<GorhomSheet>(null);
  const insets = useSafeAreaInsets();
  // Stays mounted while the sheet slides away, then unmounts.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);
  // A button inside asked to close: slide away first, then tell the parent.
  const [closing, setClosing] = useState(false);
  // Sheet spring: ~300 ms, a little give, no bounce past the top.
  const animationConfigs = useBottomSheetSpringConfigs({ ...springs.sheet, overshootClamping: true, reduceMotion: ReduceMotion.System });
  useEffect(() => {
    if (!visible || closing) ref.current?.close();
  }, [visible, closing]);
  const close = useCallback(() => setClosing(true), []);
  const closed = useCallback(() => {
    setShown(false);
    setClosing(false);
    onClose();
  }, [onClose]);
  const backdrop = useCallback((p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" opacity={0.6} />, []);
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GorhomSheet
          ref={ref}
          index={0}
          enableDynamicSizing
          enablePanDownToClose
          onClose={closed}
          animationConfigs={animationConfigs}
          backdropComponent={backdrop}
          backgroundStyle={{ backgroundColor: night.card, borderRadius: radii.card }}
          handleIndicatorStyle={{ backgroundColor: night.tertiary, width: 40 }}
          accessibilityLabel={accessibilityLabel}
        >
          <BottomSheetScrollView contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: insets.bottom + 16 }, style]}>{children(close)}</BottomSheetScrollView>
        </GorhomSheet>
      </GestureHandlerRootView>
    </Modal>
  );
}
