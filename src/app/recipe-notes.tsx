import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FitSheet } from '../components/FitSheet';
import { Button } from '../components/brio';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

/**
 * "My notes" for a recipe: a small native sheet from the recipe page's notes row (the field used to
 * sit on the page itself, and a tap near it opened the keyboard by accident). Done or a swipe down
 * both keep what you wrote.
 */
export default function RecipeNotes() {
  const [focused, setFocused] = useState(false);
  // With the keyboard up the sheet is pushed up too: the box only gets the room that is left, so the title
  // never ends up under the status bar.
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (e) => setKeyboard(e.endCoordinates.height));
    const showed = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => [show, showed, hide].forEach((l) => l.remove());
  }, []);
  // Title block (about 86) + button (about 64) + the gaps, under the status bar with a margin.
  const room = Math.max(72, height - keyboard - insets.top - 24 - 86 - 64 - 32);
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe, notes, setNote } = useStore();
  const recipe = getRecipe(id);
  const saved = (id && notes[id]) || '';
  const [draft, setDraft] = useState(saved);

  // Saves once, when the sheet closes (Done or a swipe down).
  const latest = useRef({ draft, saved });
  useEffect(() => {
    latest.current = { draft, saved };
  }, [draft, saved]);
  useEffect(
    () => () => {
      const { draft: text, saved: before } = latest.current;
      if (id && text.trim() !== before.trim()) {
        setNote(id, text.trim());
        toast({ message: 'Noted!', icon: 'notes' });
      }
    },
    // Only on close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!recipe) return null;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <FitSheet
      testID="notes-sheet"
      header={
        <View style={styles.head}>
          <Text style={type.m} accessibilityRole="header">
            My notes
          </Text>
          <Text style={[type.callout, styles.mute]} numberOfLines={1}>
            {recipe.title}
          </Text>
        </View>
      }
      footer={<Button label="Done" onPress={close} testID="notes-done" />}
    >
      <TextInput
        autoFocus
        maxFontSizeMultiplier={1.3}
        value={draft}
        onChangeText={setDraft}
        placeholder="Swaps, tweaks, who loved it…"
        placeholderTextColor={color.ink3}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline
        accessibilityLabel={`My notes for ${recipe.title}`}
        style={[styles.field, { minHeight: Math.min(140, room), maxHeight: Math.min(220, room) }, focused && styles.focused]}
        testID="notes-field"
      />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  mute: { color: color.ink2 },
  field: { ...type.body, color: color.ink, minHeight: 140, maxHeight: 220, borderRadius: 24, backgroundColor: color.fill, borderWidth: 2, borderColor: color.fill, padding: 16, textAlignVertical: 'top', borderCurve: 'continuous', outlineStyle: 'none' } as never,
  focused: { borderColor: color.ink },
});
