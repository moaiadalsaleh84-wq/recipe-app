/**
 * Home's one big card: tonight's dinner. Its photo with the name on it, then "Cook tonight" and a shuffle button
 * (another idea slides in from behind). Once dinner is cooked the same card shows what you made, a green
 * "Cooked" and tomorrow's dinner, in the same place.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Recipe } from '../../data/mock';
import { prefetchHero } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { duration } from '../../lib/text';
import { PRESS } from '../../motion';
import { box, floatShadow, layout, noWidows, photoText, radii, roles, shade, typography } from '../../theme';
import { Icon } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { Button } from '../ui/Button';
import { CardStack } from '../ui/CardStack';
import { Chip } from '../ui/Chip';
import { IconButton } from '../ui/IconButton';
import { PressableScale } from '../ui/PressableScale';

const openRecipe = (id: string) => pushOnce({ pathname: '/recipe/[id]', params: { id } });
const startCooking = (id: string) => pushOnce({ pathname: '/cook/[id]', params: { id } });

/** 4:5, or a little shorter on a small phone, so "Cook tonight" is on screen without scrolling. */
function usePhotoHeight() {
  const { width, height } = useWindowDimensions();
  return Math.round(Math.min((Math.min(width, 700) - layout.screen * 2) * 1.25, height * 0.53));
}

function Card({ recipe, top, label, shorter = 0, children }: { recipe: Recipe; top: boolean; label: string; /** Points off the photo, for a taller bottom part. */ shorter?: number; children: ReactNode }) {
  const height = usePhotoHeight() - shorter;
  useEffect(() => prefetchHero(recipe), [recipe]);
  return (
    <View style={[box, floatShadow, styles.card]}>
      <PressableScale onPress={() => openRecipe(recipe.id)} scaleTo={PRESS.card} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens the recipe" testID={top ? 'home-photo' : undefined}>
        <PhotoFrame recipe={recipe} radius={PHOTO_RADIUS} iconSize={64} style={{ height }}>
          <LinearGradient pointerEvents="none" colors={[shade(0), shade(0.7)]} style={styles.shade} />
          <View pointerEvents="none" style={styles.words}>
            <Text style={[typography.title1, noWidows.balanced, styles.white]} numberOfLines={2} accessibilityRole="header" {...noWidows.props}>
              {recipe.title}
            </Text>
            <Text style={[typography.footnote, styles.white]}>{`${duration(recipe.minutes)} · ${recipe.difficulty}`}</Text>
          </View>
        </PhotoFrame>
      </PressableScale>
      {children}
    </View>
  );
}

/** Tonight's ideas, one card each. `index` keeps counting up; the list starts over. */
export function TonightIdeas({ ideas, index, onAnother }: { ideas: Recipe[]; index: number; onAnother: () => void }) {
  return (
    <View testID="home-tonight">
      <CardStack
        index={index}
        count={ideas.length}
        render={(k, top) => {
          const recipe = ideas[k % ideas.length];
          return (
            <Card recipe={recipe} top={top} label={`Tonight’s pick: ${recipe.title}, ${recipe.minutes} min, ${recipe.difficulty}`}>
              <View style={styles.acts}>
                <Button label="Cook tonight" haptic="medium" onPress={() => startCooking(recipe.id)} style={{ flex: 1 }} testID={top ? 'home-cook' : undefined} />
                {ideas.length > 1 && <IconButton icon="shuffle" label="Show another dinner" onPress={onAnother} haptic={null} style={styles.shuffle} testID={top ? 'home-another' : undefined} />}
              </View>
            </Card>
          );
        }}
      />
    </View>
  );
}

/** Dinner's done: the same card with what you ate, "Cooked · 3-day streak" and tomorrow's dinner. */
export function TonightDone({ recipe, leftovers, streak, next }: { recipe: Recipe; leftovers: boolean; streak: number; next?: Recipe }) {
  return (
    <View testID="home-done">
      {/* Its bottom part has two lines (and "Tomorrow" must clear the tab bar): the photo gives up that room. */}
      <Card recipe={recipe} top label={`Tonight’s dinner: ${recipe.title}`} shorter={next ? 64 : 0}>
        <View style={styles.done}>
          <Chip good icon="check" label={`${leftovers ? 'Leftovers' : 'Cooked'}${streak > 0 ? ` · ${streak}-day streak` : ''}`} />
          {next && (
            <PressableScale onPress={() => openRecipe(next.id)} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${next.title}. Open the recipe`} style={styles.next} testID="home-tomorrow">
              <Text style={[typography.footnote, { color: roles.ink2, flexShrink: 1 }]} numberOfLines={1}>
                {'Tomorrow: '}
                <Text style={{ color: roles.ink }}>{next.title}</Text>
              </Text>
              <Icon name="chevronRight" size={11} color={roles.ink2} />
            </PressableScale>
          )}
        </View>
      </Card>
    </View>
  );
}

/** The photo sits just inside the card's 1 px line. */
const PHOTO_RADIUS = radii.card - 1;
const styles = StyleSheet.create({
  card: { borderRadius: radii.card },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  words: { position: 'absolute', left: 20, right: 20, bottom: 16, gap: 4 },
  white: { color: roles.onBrand, ...photoText },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  shuffle: { width: layout.button, height: layout.button },
  done: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 4, minHeight: layout.button + 24 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
});
