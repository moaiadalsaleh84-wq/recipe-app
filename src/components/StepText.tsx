import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Ingredient } from '../data/mock';
import { haptics } from '../lib/haptics';
import { stepMentions, type Mention } from '../lib/stepMentions';
import { alpha, radii, roles, typography } from '../theme';
import { FoodIcon } from './FoodIcon';
import { Text } from './Text';

/**
 * A step's text with the ingredients' names marked: each one gets its sticker icon and a soft highlight, so you find it at a
 * glance. Tap one and a small bubble says how much of it you need (`amountOf`). Used on the recipe page's Steps tab and in Cook mode.
 *
 * `plain` renders the other words yourself (Cook mode colours the amounts and times in them).
 */
export function StepText({ text, ingredients, amountOf, style, onButter = false, quiet = false, onPick, plain, ...rest }: {
  text: string;
  ingredients: Ingredient[];
  /** "700 g chicken thighs", for the bubble. */
  amountOf?: (ing: Ingredient) => string;
  style: StyleProp<TextStyle>;
  /** On Cook mode's butter background: the highlight is white. */
  onButter?: boolean;
  plain?: (words: string) => ReactNode;
  /** Big step text: an ingredient is just underlined, so the lines stay even. Tapping it calls `onPick` (no bubble). */
  quiet?: boolean;
  onPick?: (ingredientId: string) => void;
} & Omit<TextProps, 'style' | 'children'>) {
  const [open, setOpen] = useState<string | null>(null);
  // A comma or full stop right after a marked word goes with it, so a line never breaks between them.
  const pieces = useMemo(() => {
    const all: (Mention & { after?: string })[] = stepMentions(text, ingredients);
    for (let i = 0; i + 1 < all.length; i++) {
      const next = all[i + 1];
      const lead = all[i].ingredient && !next.ingredient ? next.text.match(/^[,.;:!?)]+/)?.[0] : undefined;
      if (lead) {
        all[i] = { ...all[i], after: lead };
        all[i + 1] = { ...next, text: next.text.slice(lead.length) };
      }
    }
    return all.filter((p) => p.text || p.ingredient);
  }, [text, ingredients]);
  // The bubble goes by itself after a moment.
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(null), 2600);
    return () => clearTimeout(id);
  }, [open]);
  const size = StyleSheet.flatten(style)?.fontSize ?? 17;
  const said = pieces.find((p) => p.ingredient?.id === open)?.ingredient;
  return (
    <View>
      <Text style={style} {...rest}>
        {pieces.map((p, i) =>
          p.ingredient && quiet ? (
            <Text key={i}>
              <Text
                accessibilityRole="button"
                accessibilityLabel={`${p.text}. Shows how much`}
                onPress={() => {
                  haptics.select();
                  onPick?.(p.ingredient!.id);
                }}
                style={styles.underline}
                testID="step-ingredient">
                {p.text}
              </Text>
              {p.after}
            </Text>
          ) : p.ingredient ? (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`${p.text}. Shows how much`}
              onPress={() => {
                haptics.select();
                setOpen((o) => (o === p.ingredient!.id ? null : p.ingredient!.id));
              }}
              style={styles.row}
              testID="step-ingredient"
            >
              <View style={[styles.chip, { backgroundColor: onButter ? alpha('#FFFFFF', 0.75) : alpha(roles.butter, 0.5), paddingVertical: Math.round(size * 0.04) }]}>
                <FoodIcon name={p.ingredient.name} aisle={p.ingredient.aisle} size={Math.round(size * 0.85)} />
                <Text style={[style, styles.word]}>{p.text}</Text>
              </View>
              {p.after ? <Text style={style}>{p.after}</Text> : null}
            </Pressable>
          ) : plain ? (
            <Text key={i}>{plain(p.text)}</Text>
          ) : (
            p.text
          ),
        )}
      </Text>
      {said && amountOf ? (
        <View style={[styles.bubble, { backgroundColor: roles.ink }]} accessibilityLiveRegion="polite" testID="step-bubble">
          <Text style={[typography.callout, { color: roles.onBrand, fontWeight: '600' }]}>{amountOf(said)}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Inline in the text: the icon and the word, on a soft rounded highlight.
  row: { flexDirection: 'row', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, borderRadius: radii.small },
  word: { includeFontPadding: false },
  underline: { textDecorationLine: 'underline', textDecorationColor: 'rgba(92,71,0,0.35)' },
  bubble: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.full },
});
