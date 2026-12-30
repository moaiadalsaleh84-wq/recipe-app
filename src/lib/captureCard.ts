import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

/** The story size: 9:16. */
export const STORY = { width: 1080, height: 1920 } as const;

/** Can this phone's share sheet be opened? (Not in a browser.) */
export const canShare = () => Sharing.isAvailableAsync();

/** Turns the card into a 1080 × 1920 picture and opens the share sheet with it. */
export async function shareCard(target: Parameters<typeof captureRef>[0]): Promise<boolean> {
  const uri = await captureRef(target, { format: 'png', quality: 1, result: 'tmpfile', ...STORY });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share' });
  return true;
}
