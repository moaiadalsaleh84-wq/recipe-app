import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/** Only asks whether there is something to paste; on iPhone that never shows the "Allow Paste" question. */
async function hasText() {
  // Looking shows a paste question on the web, so there the button stays on until a paste turns out empty.
  if (Platform.OS === 'web') return true;
  try {
    return (await Clipboard.hasStringAsync()) || (Platform.OS === 'ios' && (await Clipboard.hasUrlAsync()));
  } catch {
    return true;
  }
}

/** Is there text to paste? Checked when the screen opens, on every copy, and when you come back to the app. */
export function useClipboardHasText() {
  const [has, setHas] = useState(false);
  useEffect(() => {
    let alive = true;
    const look = () => void hasText().then((yes) => alive && setHas(yes));
    look();
    const app = AppState.addEventListener('change', (s) => s === 'active' && look());
    const copy = Platform.OS === 'web' ? null : Clipboard.addClipboardListener(look);
    return () => {
      alive = false;
      app.remove();
      copy?.remove();
    };
  }, []);
  /** A paste gave nothing after all. */
  const empty = useCallback(() => setHas(false), []);
  return { has, empty };
}
