import { useIsFocused } from 'expo-router';
import { useState } from 'react';

/**
 * The value, but it only changes while this screen is showing. A streak that went up in Cook mode then
 * rolls on Home after you're back, not while Home is still covered.
 */
export function useFocusedValue<T extends string | number | boolean>(value: T): T {
  const focused = useIsFocused();
  const [shown, setShown] = useState(value);
  if (focused && shown !== value) setShown(value);
  return focused ? value : shown;
}
