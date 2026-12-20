/**
 * Each cooked dinner keeps its own name and picture, so its stamp on the Wall survives the recipe being removed.
 * Also the Wall's months.
 */
import type { CookedEntry, Recipe } from '../data/mock';

/** Recipes the app had before: dinners stamped then only know the id. */
const RETIRED: Record<string, string> = {
  'pepper-feta-penne': 'Roasted Pepper & Feta Penne',
  'masala-dosa': 'Crispy Masala Dosa',
  'chicken-fried-rice': 'Chicken Fried Rice',
  'crispy-chicken-burger': 'Crunchy Chicken Burger',
  'apple-turnovers': 'Flaky Apple Turnovers',
  'mushroom-spaghetti': 'Creamy Mushroom Spaghetti',
  'crispy-samosas': 'Crispy Vegetable Samosas',
  'chocolate-raspberry-cake': 'Chocolate Raspberry Cake',
  'strawberry-cream-squares': 'Strawberry Cream Squares',
  'green-curry': 'Weeknight Green Curry',
  pancakes: 'Fluffy Lemon Pancakes',
  'salmon-bowl': 'Crispy Salmon Rice Bowl',
  brownies: 'Gooey Tahini Brownies',
  'hummus-plate': 'Loaded Hummus Plate',
};

/** What a stamp keeps of its recipe. The app's own photos are found by the recipe's id, so only other pictures are kept. */
export function dishOf(r: Pick<Recipe, 'title' | 'image' | 'importedImage'>): { title: string; image?: string } {
  const uri = r.image && typeof r.image === 'object' ? r.image.uri : undefined;
  const image = uri && r.importedImage && uri === r.importedImage.card ? r.importedImage.square : uri;
  return image ? { title: r.title, image } : { title: r.title };
}

/** Dinners saved before names were kept get one now, from their recipe if it's still there. */
export function withDishes(cooked: CookedEntry[], recipes: Pick<Recipe, 'id' | 'title' | 'image' | 'importedImage'>[]): CookedEntry[] {
  return cooked.map((c) => {
    if (c.title) return c;
    const r = recipes.find((x) => x.id === c.recipeId);
    const dish = r ? dishOf(r) : RETIRED[c.recipeId] ? { title: RETIRED[c.recipeId] } : undefined;
    return dish ? { ...c, ...dish } : c;
  });
}

/** Newest first, by month. The year shows only when it isn't this one. */
export function byMonth(cooked: CookedEntry[], now: Date): { key: string; label: string; items: CookedEntry[] }[] {
  const months: { key: string; label: string; items: CookedEntry[] }[] = [];
  for (const c of [...cooked].sort((a, b) => b.date.localeCompare(a.date))) {
    const d = new Date(c.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (months[months.length - 1]?.key !== key) {
      const month = d.toLocaleDateString('en-GB', { month: 'long' });
      months.push({ key, label: d.getFullYear() === now.getFullYear() ? month : `${month} ${d.getFullYear()}`, items: [] });
    }
    months[months.length - 1].items.push(c);
  }
  return months;
}
