/**
 * Which small sticker icon an ingredient gets (components/FoodIcon). The pictures are Microsoft's Fluent Emoji (Flat), MIT
 * licence (assets/ingredient-icons/LICENSE-fluent-emoji.txt), turned into sticker PNGs with a white outline.
 *
 * Matching goes from specific to general: the ingredient's own words ("broccoli"), then the kind from lib/foodKind
 * ("Red peppers" → pepper), then the shop aisle (a vegetable, meat, dairy, spice, grain or other icon), so every
 * ingredient gets one. Kept free of app imports so it can be tested with plain Node (scripts/ingredientIcons.test.ts).
 */
import { foodKind, type FoodKind } from './foodKind.ts';

/** Every icon there is: the key is the file name in assets/ingredient-icons, the value the Fluent Emoji it was made from. */
export const ICON_SOURCES = {
  tomato: 'Tomato', pepper: 'Bell pepper', chili: 'Hot pepper', carrot: 'Carrot', onion: 'Onion', garlic: 'Garlic', potato: 'Potato',
  mushroom: 'Mushroom', lemon: 'Lemon', apple: 'Red apple', strawberry: 'Strawberry', berries: 'Blueberries', cherry: 'Cherries',
  grapes: 'Grapes', banana: 'Banana', orange: 'Tangerine', pear: 'Pear', peach: 'Peach', mango: 'Mango', pineapple: 'Pineapple',
  coconut: 'Coconut', avocado: 'Avocado', broccoli: 'Broccoli', cucumber: 'Cucumber', corn: 'Ear of corn', eggplant: 'Eggplant',
  leafy: 'Leafy green', herb: 'Herb', peas: 'Pea pod', beans: 'Beans', nuts: 'Peanuts', olive: 'Olive', egg: 'Egg', milk: 'Glass of milk',
  butter: 'Butter', cheese: 'Cheese wedge', yogurt: 'Bowl with spoon', chicken: 'Poultry leg', meat: 'Cut of meat', bacon: 'Bacon',
  fish: 'Fish', shrimp: 'Shrimp', pasta: 'Spaghetti', rice: 'Cooked rice', flour: 'Sheaf of rice', salt: 'Salt', spice: 'Fallen leaf',
  chocolate: 'Chocolate bar', honey: 'Honey pot', sauce: 'Jar', bread: 'Bread', bun: 'Hamburger', pastry: 'Croissant', cake: 'Shortcake',
  dough: 'Flatbread', batter: 'Pancakes', coffee: 'Hot beverage',
  /* One for each aisle, for anything not matched above. */
  vegetable: 'Green salad', dairy: 'Glass of milk', protein: 'Cut of meat', bakery: 'Bread', pantry: 'Canned food', other: 'Shopping cart',
} as const;
export type IconKey = keyof typeof ICON_SOURCES;

/** The ingredient's own words, most specific first. */
const words: [RegExp, IconKey][] = [
  [/\bketchup|\btomato (sauce|puree|paste)|\bpasta sauce/i, 'sauce'], [/\btomato/i, 'tomato'],
  [/\bbroccoli/i, 'broccoli'], [/\bavocado|\bguacamole/i, 'avocado'], [/\bcucumber|\bgherkin|\bcourgette|\bzucchini/i, 'cucumber'],
  [/\bsweetcorn|\bcorn\b|\bmaize/i, 'corn'], [/\baubergine|\beggplant/i, 'eggplant'], [/\bbanana/i, 'banana'], [/\bpineapple/i, 'pineapple'],
  [/\bmango/i, 'mango'], [/\bpeach|\bnectarine|\bapricot/i, 'peach'], [/\bpears?\b/i, 'pear'], [/\bcherr(y|ies)/i, 'cherry'], [/\bgrapes?\b|\braisin|\bsultana/i, 'grapes'],
  [/\bcoconut/i, 'coconut'], [/\borange|\btangerine|\bclementine|\bmandarin/i, 'orange'],
  [/\bbaking powder/i, 'flour'], [/\bsalt\b/i, 'salt'], [/\bbacon|\bpancetta|\bchorizo|\bsausage|\bsalami|\bham\b/i, 'bacon'], [/\bprawns?\b|\bshrimp/i, 'shrimp'],
  [/\bpeanut|\balmond|\bcashew|\bwalnut|\bpistachio|\bhazelnut|\bpecan|\bnuts?\b|\btahini/i, 'nuts'], [/\bolives?\b/i, 'olive'],
  [/\bchickpea|\bbeans?\b|\blentil|\bhummus/i, 'beans'], [/\btortilla|\bwrap|\bnaan|\bpitta?\b|\bflatbread|\bchapati|\bdosa/i, 'dough'],
  [/\bchilli|\bchili|\bjalape|\bcayenne|\bgochujang|\bsriracha|\bharissa/i, 'chili'],
  [/\bketchup|\bmustard\b|\bvinegar|\bstock|\bbroth|\bbouillon|\bpesto|\bsalsa|\bdressing|\bcoconut milk/i, 'sauce'],
  [/\bjam\b|\bmarmalade/i, 'honey'], [/\bbeef|\bsteak|\blamb|\bpork|\bveal|\bbrisket|\bribs?\b|\bkebab|\bdoner/i, 'meat'],
];

/** The kinds of lib/foodKind, each shown by one icon. */
const byKind: Record<FoodKind, IconKey> = {
  tomato: 'tomato', pepper: 'pepper', carrot: 'carrot', onion: 'onion', garlic: 'garlic', potato: 'potato', mushroom: 'mushroom', lemon: 'lemon',
  apple: 'apple', strawberry: 'strawberry', raspberry: 'berries', herb: 'herb', cabbage: 'leafy', peas: 'peas', egg: 'egg', milk: 'milk',
  cream: 'milk', yogurt: 'yogurt', butter: 'butter', cheese: 'cheese', chicken: 'chicken', mince: 'meat', fish: 'fish', penne: 'pasta',
  spaghetti: 'pasta', rice: 'rice', flour: 'flour', sugar: 'salt', cocoa: 'chocolate', oil: 'olive', soy: 'sauce', passata: 'tomato',
  spice: 'spice', cinnamon: 'spice', vanilla: 'spice', bread: 'bread', bun: 'bun', pastry: 'pastry', cake: 'cake', dough: 'dough',
  batter: 'batter', coffee: 'coffee', mayo: 'sauce', honey: 'honey',
  produce: 'vegetable', dairy: 'dairy', meat: 'protein', bakery: 'bakery', pantry: 'pantry', basket: 'other',
};

/** The icon for an ingredient: always one (the aisle's icon if nothing more specific fits). */
export function ingredientIcon(name: string, aisle?: string): IconKey {
  const hit = words.find(([re]) => re.test(name));
  if (hit) return hit[1];
  return byKind[foodKind(name, aisle)];
}

/** The Fluent Emoji names this app uses, once each (for the credits). */
export const iconSourceNames = () => [...new Set(Object.values(ICON_SOURCES))].sort();
