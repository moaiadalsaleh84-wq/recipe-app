/**
 * Home's one big card: tonight's dinner, a solid orange block. Its photo sits on it whole, with rounded corners,
 * then the name, "Cook tonight" and a shuffle button (another idea slides in from behind). Once dinner is cooked
 * the same block turns basil green and shows what you made, "Cooked" and tomorrow's dinner, in the same place.
 */
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Recipe } from '../../data/mock';
import { prefetchHero } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { duration } from '../../lib/text';
import { PRESS } from '../../motion';
import { layout, noWidows, radii, roles, typography } from '../../theme';
import { Icon } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { Button } from '../ui/Button';
import { CardStack } from '../ui/CardStack';
import { Block, BLOCKS, type BlockColor } from '../ui/Block';
import { IconButton } from '../ui/IconButton';
import { PressableScale } from '../ui/PressableScale';

const openRecipe = (id: string) => pushOnce({ pathname: '/recipe/[id]', params: { id } });
const startCooking = (id: string) => pushOnce({ pathname: '/cook/[id]', params: { id } });

/** 4:3 (the whole photo), or a little shorter on a small phone, so "Cook tonight" is on screen without scrolling. */
function usePhotoHeight() {
  const { width, height } = useWindowDimensions();
  return Math.round(Math.min((Math.min(width, 700) - layout.screen * 2 - PAD * 2) * 0.75, height * 0.34));
}

function Card({ recipe, top, label, color = 'orange', shorter = 0, children }: { recipe: Recipe; top: boolean; label: string; color?: BlockColor; /** Points off the photo, for a taller bottom part. */ shorter?: number; children: ReactNode }) {
  const height = usePhotoHeight() - shorter;
  const on = BLOCKS[color].on;
  useEffect(() => prefetchHero(recipe), [recipe]);
  return (
    <Block color={color}>
      <PressableScale onPress={() => openRecipe(recipe.id)} scaleTo={PRESS.card} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Opens the recipe" testID={top ? 'home-photo' : undefined} style={styles.top}>
        <PhotoFrame recipe={recipe} radius={radii.card} iconSize={64} style={{ height }} />
        <View style={styles.words}>
          <Text style={[typography.title1, noWidows.balanced, { color: on }]} numberOfLines={2} accessibilityRole="header" {...noWidows.props}>
            {recipe.title}
          </Text>
          <Text style={[typography.callout, { color: on }]}>{`${duration(recipe.minutes)} · ${recipe.difficulty}`}</Text>
        </View>
      </PressableScale>
      {children}
    </Block>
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
                <Button kind="white" label="Cook tonight" haptic="medium" onPress={() => startCooking(recipe.id)} style={{ flex: 1 }} testID={top ? 'home-cook' : undefined} />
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
      <Card recipe={recipe} top color="basil" label={`Tonight’s dinner: ${recipe.title}`} shorter={next ? 64 : 0}>
        <View style={styles.done}>
          <View style={styles.cooked}>
            <Icon name="check" size={18} color={roles.onBrand} weight="bold" />
            <Text style={[typography.headline, { color: roles.onBrand }]}>{`${leftovers ? 'Leftovers' : 'Cooked'}${streak > 0 ? ` · ${streak}-day streak` : ''}`}</Text>
          </View>
          {next && (
            <PressableScale onPress={() => openRecipe(next.id)} accessibilityRole="button" accessibilityLabel={`Tomorrow: ${next.title}. Open the recipe`} style={styles.next} testID="home-tomorrow">
              <Text style={[typography.footnote, { color: roles.onBrand, flexShrink: 1 }]} numberOfLines={1}>
                {'Tomorrow: '}
                <Text style={{ color: roles.onBrand, fontWeight: '700' }}>{next.title}</Text>
              </Text>
              <Icon name="chevronRight" size={11} color={roles.onBrand} />
            </PressableScale>
          )}
        </View>
      </Card>
    </View>
  );
}

/** Space between the block's edge and the photo. */
const PAD = 12;
const styles = StyleSheet.create({
  top: { padding: PAD, paddingBottom: 0 },
  words: { paddingHorizontal: 8, paddingTop: 12, gap: 2 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: PAD, paddingTop: 12 },
  shuffle: { width: layout.button, height: layout.button },
  cooked: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  done: { paddingHorizontal: PAD + 8, paddingTop: 12, paddingBottom: 12, gap: 4, minHeight: layout.button },
  next: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
});
