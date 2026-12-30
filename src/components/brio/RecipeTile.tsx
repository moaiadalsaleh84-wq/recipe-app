import { memo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Recipe } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { prefetchHero } from '../../lib/prefetch';
import { pushOnce } from '../../lib/pushOnce';
import { dinnerStamp } from '../../lib/stampSeed';
import { duration } from '../../lib/text';
import { PRESS, usePress } from '../../motion';
import { useStoreSelector } from '../../state/store';
import { color } from '../../theme/brio';
import { Icon, type IconName } from '../Icon';
import { PhotoFrame } from '../PhotoFrame';
import { Text } from '../Text';
import { CardMenu } from '../ui/RecipeCard';
import type { DustInfo } from '../../lib/dust';
import { Dust } from './Dust';
import { Stamp } from './stamp/Stamp';

type Props = {
  recipe: Recipe;
  width: number;
  /** Taller than wide, so two columns don't line up. */
  tall?: boolean;
  /** The grey line under the name. */
  meta?: string;
  metaIcon?: IconName;
  /** How often it was cooked: shown as a stamp. A favorite never cooked gets a heart stamp. */
  times?: number;
  /** Opened from inside this cookbook: its page then offers "Remove from this cookbook". */
  bookId?: string;
  /** In a row of suggestions: a recipe without a photo is a plate with a big mark. */
  plate?: boolean;
  /** A save you never cooked, once it gathers dust (lib/dust): dust over the photo. */
  dust?: DustInfo | null;
};

/** A recipe in a grid: the photo with its time, then the name. Tap opens it; press and hold shows Cook, Add to plan and Favorite. */
export const RecipeTile = memo(function RecipeTile({ recipe, width, tall, meta, metaIcon, times = 0, bookId, plate, dust }: Props) {
  const fav = useStoreSelector((s) => s.favorites.includes(recipe.id));
  const card = useRef<ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [held, setHeld] = useState(false);
  const press = usePress({ scale: PRESS.base });
  const hold = () => {
    haptics.press('medium');
    card.current?.measureInWindow((x, y) => {
      setHeld(true);
      setMenu({ x: x + 12, y: y + 12 });
    });
  };
  const time = duration(recipe.minutes);
  const height = Math.round(tall ? width / 0.78 : width);
  return (
    <View ref={card} collapsable={false} style={{ width }} testID={`tile-${recipe.id}`}>
      <Pressable
        onPressIn={() => {
          prefetchHero(recipe);
          press.onPressIn();
        }}
        onPressOut={press.onPressOut}
        onPress={() => {
          haptics.tap();
          pushOnce({ pathname: '/recipe/[id]', params: bookId ? { id: recipe.id, book: bookId } : { id: recipe.id } });
        }}
        onLongPress={hold}
        accessibilityRole="button"
        accessibilityLabel={[recipe.title, time, meta, fav ? 'favorite' : ''].filter(Boolean).join(', ')}
        accessibilityHint="Opens the recipe. Press and hold for more"
        accessibilityActions={[{ name: 'longpress', label: 'More' }]}
        onAccessibilityAction={hold}>
        <Animated.View style={press.style}>
          <View>
            <PhotoFrame recipe={recipe} radius={22} plate={plate ? width : undefined} style={{ width, height }}>
              {!!dust && <Dust stage={dust.stage} seed={recipe.id} radius={20} size={width} />}
              <View style={styles.time}>
                <Icon name="clock" size={13} color={color.ink} />
                <Text maxFontSizeMultiplier={1.1} style={styles.timeText}>{time}</Text>
              </View>
            </PhotoFrame>
            {(times > 0 || fav) && (
              <View style={styles.stamp}>
                {times > 0 ? <Stamp size={46} seed={dinnerStamp({ date: '2026-01-01', recipeId: recipe.id }).seed} kind="solid" day={String(times)} backing /> : <Stamp size={46} seed={recipe.id} kind="fav" day="♥" backing />}
              </View>
            )}
          </View>
          <Text style={styles.name} numberOfLines={2}>
            {recipe.title}
          </Text>
          {!!meta && (
            <View style={styles.meta}>
              {metaIcon && <Icon name={metaIcon} size={12} color={color.ink2} />}
              <Text style={styles.metaText} numberOfLines={1}>
                {meta}
              </Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
      {held && <CardMenu recipe={recipe} at={menu} onClose={() => setMenu(null)} bookId={bookId} />}
    </View>
  );
});

const styles = StyleSheet.create({
  time: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 9, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.88)' },
  timeText: { fontSize: 12, fontWeight: '600', color: color.ink },
  stamp: { position: 'absolute', right: -6, top: -7 },
  name: { marginTop: 8, fontSize: 16, lineHeight: 20, fontWeight: '600', color: color.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  metaText: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: color.ink2 },
});
