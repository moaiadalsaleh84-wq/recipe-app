/**
 * The small sticker icon next to an ingredient (recipe page, Gather, Groceries, cook-mode chips).
 *
 *   <FoodIcon name="Red peppers" aisle="Produce" />
 *
 * The icon comes from lib/ingredientIcons (Microsoft's Fluent Emoji, MIT, with a white outline), always one: the
 * ingredient's own picture, or its aisle's.
 */
import { Image } from 'expo-image';
import { ingredientIcon } from '../lib/ingredientIcons';
import { INGREDIENT_ICONS } from './ingredientIconAssets';

export function FoodIcon({ name, aisle, size = 28 }: { name: string; aisle?: string; size?: number }) {
  return <Image source={INGREDIENT_ICONS[ingredientIcon(name, aisle)]} style={{ width: size, height: size }} contentFit="contain" accessibilityElementsHidden importantForAccessibility="no" accessibilityIgnoresInvertColors />;
}
