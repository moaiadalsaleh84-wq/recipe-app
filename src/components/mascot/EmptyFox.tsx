import { View } from 'react-native';
import { roles } from '../../theme';
import { FOX_SIZE, Mascot } from './Fox';

/** The one fox for empty states: asleep, still and quiet, on a soft tinted circle. The same pose everywhere; never for errors. */
export function EmptyFox({ size = FOX_SIZE.side }: { size?: number }) {
  const disc = Math.round(size * 1.4);
  return (
    <View style={{ width: disc, height: disc, borderRadius: disc / 2, backgroundColor: roles.brandSoft, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
      <Mascot pose="doze" size={size} mood="still" popIn={false} testID="empty-fox" />
    </View>
  );
}
