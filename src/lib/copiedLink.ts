/**
 * Is there a link on the clipboard? Home offers it as one tap ("Import the link you copied?").
 * On iPhone we only ask whether there is one (that shows no "Allow Paste" question); the link itself
 * is read when you tap. Looked up when the app opens and each time you come back to it.
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { asLink } from './sourceLink';

async function hasLink() {
  try {
    if (Platform.OS === 'ios') return await Clipboard.hasUrlAsync();
    // The web would show a paste question just for looking.
    if (Platform.OS === 'web') return false;
    return !!asLink((await Clipboard.getStringAsync()).trim());
  } catch {
    return false;
  }
}

/** `offer`: show the pill. `take()`: read the link and stop offering it (null when it's gone or not allowed). */
export function useCopiedLink() {
  const [offer, setOffer] = useState(false);
  useEffect(() => {
    let alive = true;
    const look = () => void hasLink().then((yes) => alive && setOffer(yes));
    look();
    // Copied in TikTok, then back here. Only a real return counts: the "Allow Paste" question itself
    // makes the app briefly inactive, never "background".
    let away = false;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') away = true;
      else if (s === 'active' && away) {
        away = false;
        look();
      }
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  const take = async () => {
    setOffer(false);
    try {
      return (await Clipboard.getStringAsync()).trim() || null;
    } catch {
      return null;
    }
  };
  return { offer, take };
}
