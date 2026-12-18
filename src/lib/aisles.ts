/**
 * Which part of the store an ingredient is in: one lookup table, by name, used for the grocery list
 * and for imported and written recipes. Kept free of app imports so it can be tested with plain Node
 * (scripts/aisles.test.ts). Something in the wrong place? Add its name to the table (the longer name
 * wins: "garlic powder" beats "garlic").
 */
import { baseIngredientName, groceryName } from './groceries.ts';

/** The aisles in the order the list shows them. */
export const SHOP_AISLES = ['Produce', 'Meat & fish', 'Dairy & eggs', 'Bakery', 'Pantry', 'Spices', 'Frozen', 'Other'] as const;
export type ShopAisle = (typeof SHOP_AISLES)[number];

const TABLE: Record<Exclude<ShopAisle, 'Other'>, string> = {
  Spices: `
    salt, pepper, black pepper, white pepper, cayenne, cayenne pepper, peppercorn, pepper flakes, red pepper flakes, chili flakes, chilli flakes,
    chili powder, chilli powder, powder, flakes, seasoning, spice, spice mix, rub, masala, curry powder, paprika, turmeric, cumin, cinnamon, nutmeg,
    cardamom, cloves powder, allspice, saffron, sumac, zaatar, fenugreek, star anise, oregano, bay leaf, bay leaves, ground ginger, ground coriander,
    coriander seed, fennel seed, mustard seed, sesame seed, chia seed, poppy seed, seeds, herbes de provence, italian herbs, vanilla, vanilla extract, extract`,
  Pantry: `
    flour, cornstarch, corn starch, starch, cornflour, cornmeal, sugar, baking powder, baking soda, bicarbonate, yeast, gelatin, cream of tartar, cocoa, cocoa powder,
    chocolate, chocolate chips, sprinkles, oats, granola, cereal, breadcrumbs, bread crumbs, panko, rice, pasta, spaghetti, penne, rigatoni, fusilli, macaroni, linguine,
    tagliatelle, fettuccine, lasagna, lasagne, orzo, gnocchi, noodles, ramen, vermicelli, couscous, quinoa, bulgur, barley, lentils, chickpeas, beans, black beans,
    kidney beans, white beans, butter beans, pinto beans, cannellini, oil, olive oil, vinegar, sauce, soy sauce, fish sauce, oyster sauce, hot sauce, tomato sauce, soy, tamari,
    worcestershire, sriracha, tabasco, gochujang, gochugaru, harissa, miso, paste, tomato paste, curry paste, garlic paste, ginger paste, puree, passata, pesto, ketchup,
    mustard, mayo, mayonnaise, relish, pickles, pickle juice, pickled, gherkins, capers, olives, kimchi, sauerkraut, hummus, tahini, salsa, guacamole dip,
    stock, stock cube, broth, bouillon, chicken stock, beef stock, chicken broth, beef broth, fish stock, gravy, coconut milk, coconut cream, coconut water, desiccated coconut, honey, syrup,
    maple syrup, molasses, jam, peanut butter, almond butter, nut butter, nutella, almonds, walnuts, pecans, cashews, peanuts, pistachios, hazelnuts, pine nuts, nuts,
    raisins, dates, cranberries dried, sun dried tomatoes, coffee, coffee beans, tea, water, mirin, rice wine, tortilla chips, crackers, cookies`,
  'Meat & fish': `
    chicken, chicken breast, chicken thigh, chicken wings, butter chicken, turkey, duck, beef, steak, sirloin, ribeye, brisket, chuck, veal, lamb, pork, mince, minced meat, ground meat, meat, meatballs, bacon,
    pancetta, prosciutto, ham, salami, pepperoni, sausage, chorizo, hot dogs, ribs, liver, drumsticks, fish, salmon, tuna, cod, haddock, halibut, tilapia, trout, sea bass,
    mackerel, sardines, anchovies, prawns, shrimp, crab, lobster, mussels, clams, scallops, squid, calamari, seafood`,
  Produce: `
    onion, spring onion, green onion, red onion, scallions, shallot, leek, chives, garlic, garlic clove, clove of garlic, ginger, tomato, cherry tomatoes, potato, sweet potato, yam, carrot, celery,
    celeriac, parsnip, turnip, beetroot, beet, radish, cucumber, courgette, zucchini, aubergine, eggplant, bell pepper, red pepper, green pepper, yellow pepper, orange pepper, sweet pepper, red bell pepper,
    mini pepper, jalapeno, jalapeño, chili, chilli, chillies, chilies, red chili, green chili, serrano, habanero, poblano, mushroom, broccoli, cauliflower, cabbage, kale, spinach, lettuce, butter lettuce,
    romaine, iceberg, rocket, arugula, salad, salad leaves, pak choi, bok choy, chard, asparagus, green beans, runner beans, peas, sugar snap, mangetout, edamame, bean sprouts, sprouts, corn, sweetcorn,
    corn on the cob, squash, butternut, butternut squash, pumpkin, okra, fennel, artichoke, avocado, tofu, tempeh, basil, parsley, coriander, coriander leaves, cilantro, mint, dill, thyme, rosemary, sage, tarragon, lemongrass,
    herbs, fresh herbs, curry leaves, lemon, lemon juice, lemon zest, lime, lime juice, lime zest, orange, orange juice, orange zest, apple, banana, berries, strawberries, blueberries, raspberries,
    blackberries, cranberries, cherries, grapes, melon, watermelon, mango, pineapple, peach, pear, plum, kiwi, papaya, pomegranate, coconut, rhubarb, apricot, figs`,
  'Dairy & eggs': `
    milk, oat milk, almond milk, soy milk, buttermilk, butter, ghee, margarine, cream, heavy cream, sour cream, whipping cream, creme fraiche, crème fraîche, yogurt, yoghurt, kefir, egg, egg yolk, egg white,
    cheese, cream cheese, cottage cheese, cheddar, mozzarella, parmesan, parmigiano, pecorino, feta, halloumi, ricotta, mascarpone, gouda, gruyere, brie, goat cheese, blue cheese, swiss cheese, provolone, paneer, burrata, quark`,
  Bakery: `
    bread, baguette, loaf, sourdough, toast, bun, brioche, roll, bagel, pita, naan, naan bread, flatbread, garlic bread, tortilla, corn tortilla, flour tortilla, wrap, ciabatta, focaccia, croissant, english muffin,
    muffin, pastry, puff pastry, filo, phyllo, dough, pizza dough, pizza base, pie crust, cake, croutons, taco shells`,
  Frozen: `ice cream, frozen, sorbet, dumplings, gyoza, fries, ice, ice cubes`,
};

const BY_NAME = new Map<string, ShopAisle>();
for (const [aisle, names] of Object.entries(TABLE)) for (const n of names.split(',')) BY_NAME.set(groceryName(n), aisle as ShopAisle);

/** The old aisle names still stored on recipes and lists, for a name the table doesn't know. */
const STORED: Record<string, ShopAisle> = { Produce: 'Produce', Bakery: 'Bakery', 'Meat & Fish': 'Meat & fish', 'Dairy & Eggs': 'Dairy & eggs', Pantry: 'Pantry' };

/** "Boneless skinless chicken thighs" → "Meat & fish". `stored`: the aisle saved with the item, used only when the name isn't in the table. */
export function shopAisle(name: string, stored?: string): ShopAisle {
  // What it's for and how it's cut don't matter: "Onion for the sauce", "Butter, melted".
  const raw = baseIngredientName(name).split(',')[0].toLowerCase();
  const text = raw.replace(/\(.*?\)/g, ' ');
  if (/\bfrozen\b/.test(text)) return 'Frozen';
  if (/\b(canned|tinned|jarred|pickled)\b|\b(can|tin|jar) of\b/.test(text)) return 'Pantry';
  // "Pepper" is the spice; "peppers" are the vegetable.
  if (/\bpeppers\b/.test(text)) return 'Produce';
  const words = groceryName(text).split(' ').filter(Boolean);
  const hit = lookUp(words);
  // Dried herbs and spices stay spices; anything else dried (fruit, beans) is on the pantry shelf.
  if (/\bdried\b/.test(text) && hit !== 'Spices') return 'Pantry';
  return hit ?? STORED[stored ?? ''] ?? 'Other';
}

function lookUp(words: string[]): ShopAisle | undefined {
  // The longest name in the table wins; of two the same length, the last one ("chicken … sauce" is a sauce).
  for (let len = Math.min(4, words.length); len > 0; len--) {
    for (let i = words.length - len; i >= 0; i--) {
      const hit = BY_NAME.get(words.slice(i, i + len).join(' '));
      if (hit) return hit;
    }
  }
  return undefined;
}
