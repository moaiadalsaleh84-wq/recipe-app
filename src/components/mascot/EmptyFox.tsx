import { FOX_SIZE, Mascot } from './Fox';

/** The one fox for empty states: asleep, still and quiet. The same pose everywhere; never for errors. */
export function EmptyFox({ size = FOX_SIZE.side }: { size?: number }) {
  return <Mascot pose="doze" size={size} mood="still" popIn={false} style={{ pointerEvents: 'none' }} testID="empty-fox" />;
}
