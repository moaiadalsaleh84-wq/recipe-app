/** A recipe as a list row (a thumbnail, the title and its meta): Cookbook lists and the plan picker. */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Recipe } from '../data/mock';
import { prefetchHero } from '../lib/prefetch';
import { pushOnce } from '../lib/pushOnce';
import { duration, nb } from '../lib/text';
import { radii, typography, useTheme } from '../theme';
import { Icon } from './Icon';
import { PhotoFrame } from './PhotoFrame';
import { Text } from './Text';
import { PressableScale } from './ui/PressableScale';

export const openRecipe = (id: string) => pushOnce({ pathname: '/recipe/[id]', params: { id } });

const useMeta = () => (r: Recipe) => `${duration(r.minutes)} · ${nb(r.calories, 'kcal')}`;

/** List row with a rounded photo, used in Saved, Plan and the picker. */
export function RecipeRow({
  recipe,
  onPress,
  subtitle,
  trailing,
  accessibilityHint = 'Opens the recipe',
  metaLines,
  label,
  thumb = 64,
}: {
  recipe: Recipe;
  onPress?: () => void;
  subtitle?: string;
  trailing?: ReactNode;
  accessibilityHint?: string;
  /** Meta on its own lines instead of `subtitle` (15, muted), e.g. ["Breakfast", "40 min · 410 kcal"]. */
  metaLines?: string[];
  /** A small label above the title ("Dinner"). */
  label?: string;
  /** Thumbnail size (64 by default). */
  thumb?: number;
}) {
  const t = useTheme();
  const meta = useMeta();
  return (
    <View style={styles.row}>
      <PressableScale onPressIn={() => prefetchHero(recipe)} onPress={onPress ?? (() => openRecipe(recipe.id))} accessibilityLabel={`${recipe.title}, ${metaLines ? metaLines.join(', ') : (subtitle ?? meta(recipe))}`} accessibilityHint={accessibilityHint} style={styles.rowMain}>
        <PhotoFrame recipe={recipe} iconSize={24} radius={radii.input} square style={{ width: thumb, height: thumb }} />
        <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
          {label ? <Text style={[styles.metaLine, { color: t.c.ink2, ...typography.footnote }]} numberOfLines={1}>{label}</Text> : null}
          <Text style={[t.type.headline, t.noWidows.balanced, { color: t.c.ink }]} numberOfLines={2} {...t.noWidows.props}>{recipe.title}</Text>
          {metaLines ? (
            metaLines.map((line) => (
              <Text key={line} style={[styles.metaLine, { color: t.c.ink2 }]}>
                {line}
              </Text>
            ))
          ) : (
            <Text style={[t.type.footnote, { color: t.c.ink2 }]} numberOfLines={1}>{subtitle ?? meta(recipe)}</Text>
          )}
        </View>
        {!trailing && <Icon name="chevronRight" size={14} color={t.c.ink3} weight="semibold" />}
      </PressableScale>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  metaLine: { ...typography.callout },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, paddingLeft: 12, paddingRight: 8, minHeight: 84 },
});
