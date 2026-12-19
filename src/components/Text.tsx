import { createContext, useContext, type ComponentProps } from 'react';
import { Text as RNText, useWindowDimensions } from 'react-native';

/** Largest the iOS text size setting may make any text, so bigger text never breaks a layout. */
export const MAX_FONT_SCALE = 1.3;

/** A tighter cap for everything inside: onboarding is drawn to fit one screen, so it uses 1. */
export const TextCap = createContext(MAX_FONT_SCALE);

/** The iOS text size setting, capped the same way: for boxes that must grow with the text inside them. */
export const useFontScale = () => Math.min(useWindowDimensions().fontScale || 1, MAX_FONT_SCALE);

/**
 * The app's Text: React Native's Text with the text size capped at 1.3x the normal size.
 * Use it everywhere instead of importing Text from react-native. (A ref passes straight through.)
 */
export function Text({ maxFontSizeMultiplier, ...rest }: ComponentProps<typeof RNText>) {
  const cap = useContext(TextCap);
  return <RNText {...rest} maxFontSizeMultiplier={Math.min(maxFontSizeMultiplier ?? cap, cap)} />;
}
