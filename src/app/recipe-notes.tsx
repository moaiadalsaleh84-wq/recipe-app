import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { FitSheet } from '../components/FitSheet';
import { TextButton } from '../components/night';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { night, radii, useTheme } from '../theme';

/**
 * "My notes" for a recipe: a small native sheet from the recipe page's notes row (the field used to
 * sit on the page itself, and a tap near it opened the keyboard by accident). Done or a swipe down
 * both keep what you wrote.
 */
export default function RecipeNotes() {
  const t = useTheme();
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
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.title2, { color: t.colors.label }]} accessibilityRole="header">
            My notes
          </Text>
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]} numberOfLines={1}>
            {recipe.title}
          </Text>
        </View>
        <TextButton label="Done" onPress={close} testID="notes-done" />
      </View>
      }
    >
      <TextInput
        autoFocus
        maxFontSizeMultiplier={1.3}
        value={draft}
        onChangeText={setDraft}
        placeholder="Swaps, tweaks, who loved it…"
        placeholderTextColor={t.colors.tertiaryLabel}
        multiline
        accessibilityLabel={`My notes for ${recipe.title}`}
        style={[t.type.body, styles.field, { color: t.colors.label, backgroundColor: t.night.card }]}
        testID="notes-field"
      />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16 },
  field: { minHeight: 140, maxHeight: 220, borderRadius: radii.input, padding: 16, textAlignVertical: 'top', borderCurve: 'continuous', borderWidth: 2, borderColor: night.edge, outlineStyle: 'none' } as never,
});
