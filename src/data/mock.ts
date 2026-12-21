export type Aisle = 'Produce' | 'Bakery' | 'Meat & Fish' | 'Dairy & Eggs' | 'Pantry' | 'Other';

export type Ingredient = {
  id: string;
  name: string;
  /** null = "a pinch" / "to taste": never scaled, no number shown. */
  quantity: number | null;
  unit: string; // '' for countable items, e.g. "2 eggs"
  aisle: Aisle;
  /** "minced", "for the crema"… shown next to the name, never scaled. */
  note?: string;
  /** Imported recipes: the amount (or the ingredient, for basics like oil) was suggested, not in the source. Its amount shows in grey. */
  estimated?: boolean;
};

/** Diet flags as checked by hand in the recipe data (used as-is, never recalculated). */
export type DietFlags = { vegetarian: boolean; vegan: boolean; glutenFree: boolean; dairyFree: boolean; porkFree: boolean };

/** Per-step data from a checked recipe file: which ingredients the step uses, and its timer. */
export type StepMeta = {
  ingredientIds: string[];
  timerSeconds: number | null;
  /** Imported recipes: the step was written by the AI (the source had no method). Shown as "est.". */
  estimated?: boolean;
};

export const categories = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Dessert'] as const;
export type Category = (typeof categories)[number];

/** Recipe tags. 'Comfort food' marks the warm, hearty dishes shown by Home's "Cozy" tile. */
export const dietTags = ['Vegetarian', 'Vegan', 'One pan', 'High protein', 'Gluten free', 'Kid friendly', 'Comfort food'] as const;
export type DietTag = (typeof dietTags)[number];

/** Filters shown on the Recipes screen. "Under 30 min" is computed from cook time. */
export const QUICK_FILTER = 'Under 30 min';
export type FilterTag = DietTag | typeof QUICK_FILTER;
export const filterTags: FilterTag[] = [QUICK_FILTER, ...dietTags];

/** Where an imported recipe came from. */
export type ImportSource = 'tiktok' | 'youtube' | 'instagram' | 'web';

/**
 * An imported recipe's picture, stored on the phone: the original as downloaded, a 4:5 food crop for
 * cards (4:3 on pictures saved before), a 4:3 crop for the recipe page (`hero`; older pictures use the
 * original), a 1:1 crop for thumbnails (WebP), and a blurhash shown while they load. `lowQuality`:
 * too small to look sharp, so the color placeholder with the fox shows instead.
 * `toCheck`: the cover still has to be looked at for captions (tries left; components/CoverCleaner).
 * `card` and `square` fall back to the original when cropping wasn't possible.
 */
export type ImportedPicture = { original: string; card: string; square: string; hero?: string; blurhash?: string; lowQuality?: boolean; toCheck?: number };

/** A bundled photo (require), a picked photo ({ uri }), or none. */
export type RecipeImage = number | { uri: string } | null;

export type Recipe = {
  id: string;
  title: string;
  image: RecipeImage;
  description: string;
  category: Category;
  minutes: number;
  servings: number;
  calories: number;
  /**
   * Grams per serving. ALL nutrition in the app is an estimate: for the sample recipes it was
   * worked out from the listed ingredients with standard food values (audited Nov 2026); for
   * imports it comes from the source or an AI estimate. Shown as "estimated per serving".
   */
  nutrition: { protein: number; carbs: number; fat: number };
  difficulty: 'Easy' | 'Medium' | 'Hard';
  /** Recipe tags. 'Quick' only comes from checked recipe data (see isQuick). */
  tags: (DietTag | 'Quick')[];
  ingredients: Ingredient[];
  steps: string[];
  /** Checked recipe data (data/pantry-pop-recipes.json) adds these. Older recipes don't have them. */
  stepMeta?: StepMeta[];
  mealType?: string;
  cuisine?: string;
  prepMinutes?: number;
  cookMinutes?: number;
  diet?: DietFlags;
  /**
   * Where the recipe came from: 'pantry-pop' = data/pantry-pop-recipes.json; 'tiktok' / 'youtube' /
   * 'web' = imported from a link by this user.
   */
  source?: 'pantry-pop' | ImportSource;
  /** Link to where the recipe came from: the original video or page. */
  sourceUrl?: string;
  /**
   * Imported recipes only, and only on this user's phone. The credit is always shown and can't be
   * removed; the picture is never used for built-in recipes, marketing, notifications or the paywall.
   */
  creatorHandle?: string;
  /** The creator's profile page (videos). */
  creatorUrl?: string;
  /** "From TikTok", "From YouTube" or the site's name: the sticker on the picture. */
  imageCreditText?: string;
  /** The imported picture, downloaded once (links expire): kept so the user can switch back to it. */
  importedImage?: ImportedPicture;
  /** Set while your own photo of the dish is the cover (store `covers`): the picture it replaced. Never saved. */
  coverReplaced?: { image: RecipeImage };
  /** What one serving is, when the source says it ("3 tenders"): shown under the stats. */
  servingSize?: string;
  /** Parts of the calories worth seeing (dips, sauces, absorbed frying oil), per serving. Already in `calories`. */
  nutritionBreakdown?: { name: string; calories: number }[];
  /** Which part of the photo cards show (Discover recipes, set by the owner): fractions of the original. */
  photoCrop?: { x: number; y: number; w: number; h: number };
  /** A Discover recipe (not saved yet): its id there and how many people saved it. */
  discover?: { id: string; saves: number };
  /** Saved from Discover: that recipe's id, for reporting it. */
  discoverId?: string;
  /** Saved from Discover and taken out again with the heart: hidden, but notes, plan and history still work. */
  unsaved?: boolean;
  /** Imported recipes: servings / time the source didn't give, estimated (shown as "est."). */
  estimated?: { servings?: boolean; time?: boolean };
  /** An import read without the AI: importing its link again replaces it (lib/roughImport.ts). Gone once you edit it. */
  rough?: boolean;
  /** True for recipes the user created. */
  custom?: boolean;
  /** When a recipe of yours was saved (ISO). Older ones carry the time in their id. */
  addedAt?: string;
  /** How a custom recipe got here. Older saved recipes have none: treat as 'manual'. */
  origin?: 'manual' | 'import';
};

/**
 * The older dozen. Their photos are in assets/recipes, from Unsplash (credited in photoCredits.ts).
 */
export const recipes: Recipe[] = [
  {
    id: 'cheesy-baked-penne',
    title: 'Cheesy Baked Penne',
    image: require('../../assets/recipes/cheesy-baked-penne.webp'),
    description: 'Penne in a creamy tomato sauce, baked under a bubbling golden cheese top.',
    category: 'Dinner',
    minutes: 40,
    servings: 4,
    calories: 640,
    nutrition: { protein: 28, carbs: 74, fat: 26 },
    difficulty: 'Easy',
    tags: ['Vegetarian', 'Kid friendly', 'Comfort food'],
    ingredients: [
      { id: 'penne', name: 'Penne', quantity: 350, unit: 'g', aisle: 'Pantry' },
      { id: 'passata', name: 'Passata', quantity: 400, unit: 'g', aisle: 'Pantry' },
      { id: 'cream', name: 'Double cream', quantity: 100, unit: 'ml', aisle: 'Dairy & Eggs' },
      { id: 'garlic', name: 'Garlic cloves', quantity: 2, unit: '', aisle: 'Produce' },
      { id: 'mozzarella', name: 'Mozzarella', quantity: 200, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'parmesan', name: 'Parmesan (or a vegetarian hard cheese)', quantity: 40, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'olive-oil', name: 'Olive oil', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'salt', name: 'Salt', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Turn the oven on to 220°C. Boil the penne in salted water for 9 minutes, then drain.',
      'Fry the chopped garlic in the oil for 1 minute, add the passata and cream and simmer for 5 minutes.',
      'Mix the penne with the sauce and tip into a baking dish.',
      'Cover with the mozzarella and parmesan and bake for 18 minutes until golden.',
    ],
  },
  {
    id: 'chicken-egg-ramen',
    title: 'Chicken & Egg Ramen',
    image: require('../../assets/recipes/chicken-egg-ramen.webp'),
    description: 'A rich broth with noodles, tender chicken and a jammy egg.',
    category: 'Dinner',
    minutes: 30,
    servings: 2,
    calories: 560,
    nutrition: { protein: 42, carbs: 60, fat: 16 },
    difficulty: 'Easy',
    tags: ['High protein', 'Comfort food'],
    ingredients: [
      { id: 'ramen', name: 'Ramen noodles', quantity: 180, unit: 'g', aisle: 'Pantry' },
      { id: 'chicken-thigh', name: 'Chicken thighs', quantity: 300, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'stock', name: 'Chicken stock', quantity: 1000, unit: 'ml', aisle: 'Pantry' },
      { id: 'egg', name: 'Eggs', quantity: 2, unit: '', aisle: 'Dairy & Eggs' },
      { id: 'ginger', name: 'Fresh ginger', quantity: 20, unit: 'g', aisle: 'Produce' },
      { id: 'garlic', name: 'Garlic cloves', quantity: 2, unit: '', aisle: 'Produce' },
      { id: 'soy-sauce', name: 'Soy sauce', quantity: 2, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'spring-onion', name: 'Spring onions', quantity: 3, unit: '', aisle: 'Produce' },
    ],
    steps: [
      'Boil the eggs for 6 and a half minutes, cool them in cold water and peel.',
      'Simmer the stock with the sliced ginger, garlic and soy sauce. Add the chicken thighs and poach for 15 minutes, until cooked through.',
      'Lift out the chicken thighs and slice them. Cook the ramen noodles in the hot stock for 3 minutes.',
      'Fill two bowls with the noodles and stock. Top with the sliced chicken thighs, halved eggs and spring onions.',
    ],
  },
  {
    id: 'prawn-fried-rice',
    title: 'Prawn Fried Rice',
    image: require('../../assets/recipes/prawn-fried-rice.webp'),
    description: 'Golden egg rice with juicy prawns and spring onions.',
    category: 'Lunch',
    minutes: 20,
    servings: 2,
    calories: 590,
    nutrition: { protein: 38, carbs: 70, fat: 17 },
    difficulty: 'Easy',
    tags: ['One pan', 'High protein'],
    ingredients: [
      { id: 'cooked-rice', name: 'Cooked rice', quantity: 400, unit: 'g', aisle: 'Pantry' },
      { id: 'prawns', name: 'Raw prawns', quantity: 300, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'egg', name: 'Eggs', quantity: 2, unit: '', aisle: 'Dairy & Eggs' },
      { id: 'peas', name: 'Peas', quantity: 100, unit: 'g', aisle: 'Produce' },
      { id: 'spring-onion', name: 'Spring onions', quantity: 4, unit: '', aisle: 'Produce' },
      { id: 'soy-sauce', name: 'Soy sauce', quantity: 2, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'vegetable-oil', name: 'Vegetable oil', quantity: 2, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Heat half the oil until very hot and fry the prawns for 3 minutes until pink. Take them out.',
      'Add the rest of the oil and scramble the eggs.',
      'Add the cold rice and peas and fry for 5 minutes.',
      'Return the prawns, add the soy sauce and spring onions and toss for 1 minute.',
    ],
  },
  {
    id: 'butter-chicken',
    title: 'Butter Chicken',
    image: require('../../assets/recipes/butter-chicken.webp'),
    description: 'Tender chicken in a silky, gently spiced tomato and butter sauce.',
    category: 'Dinner',
    minutes: 45,
    servings: 4,
    calories: 520,
    nutrition: { protein: 40, carbs: 10, fat: 36 },
    difficulty: 'Medium',
    tags: ['High protein', 'Gluten free', 'Comfort food'],
    ingredients: [
      { id: 'chicken-thigh', name: 'Chicken thighs', quantity: 700, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'yogurt', name: 'Greek yogurt', quantity: 150, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'butter', name: 'Butter', quantity: 60, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'passata', name: 'Passata', quantity: 500, unit: 'g', aisle: 'Pantry' },
      { id: 'garam-masala', name: 'Garam masala', quantity: 2, unit: 'tsp', aisle: 'Pantry' },
      { id: 'cream', name: 'Double cream', quantity: 100, unit: 'ml', aisle: 'Dairy & Eggs' },
      { id: 'salt', name: 'Salt', quantity: 0.5, unit: 'tsp', aisle: 'Pantry' },
      { id: 'rice', name: 'Basmati rice', quantity: 300, unit: 'g', aisle: 'Pantry' },
    ],
    steps: [
      'Mix the chicken with the yogurt, garam masala and a little salt. Leave it for 15 minutes.',
      'Fry the chicken in a hot pan until the edges turn dark brown. Put it on a plate. Tip: let extra marinade drip off and cook in batches in a very hot pan, so it chars instead of steaming.',
      'Melt the butter in the pan. Add the passata and cook gently for 10 minutes until thick.',
      'Stir in the cream and the chicken. Cook gently for 10 more minutes, until the chicken is cooked through. Serve with rice.',
    ],
  },
  {
    id: 'grilled-chicken-skewers',
    title: 'Grilled Chicken Skewers',
    image: require('../../assets/recipes/grilled-chicken-skewers.webp'),
    description: 'Charred chicken with peppers and courgette in a lemon and garlic marinade.',
    category: 'Dinner',
    minutes: 45,
    servings: 4,
    calories: 340,
    nutrition: { protein: 40, carbs: 10, fat: 15 },
    difficulty: 'Easy',
    tags: ['High protein', 'Gluten free', 'Kid friendly'],
    ingredients: [
      { id: 'chicken-breast', name: 'Chicken breast', quantity: 700, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'red-pepper', name: 'Red peppers', quantity: 2, unit: '', aisle: 'Produce' },
      { id: 'courgette', name: 'Courgettes', quantity: 2, unit: '', aisle: 'Produce' },
      { id: 'red-onion', name: 'Red onion', quantity: 1, unit: '', aisle: 'Produce' },
      { id: 'lemon', name: 'Lemon', quantity: 1, unit: '', aisle: 'Produce' },
      { id: 'garlic', name: 'Garlic cloves', quantity: 2, unit: '', aisle: 'Produce' },
      { id: 'olive-oil', name: 'Olive oil', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'paprika', name: 'Paprika', quantity: 2, unit: 'tsp', aisle: 'Pantry' },
      { id: 'salt', name: 'Salt', quantity: 1, unit: 'tsp', aisle: 'Pantry' },
    ],
    steps: [
      'Cut the chicken breast, red peppers, courgettes and red onion into chunks.',
      'Mix with the oil, lemon juice, garlic, paprika and salt and leave for 15 minutes.',
      'Thread onto skewers.',
      'Grill for 12 minutes, turning, until the chicken is cooked through.',
    ],
  },
  {
    id: 'berry-french-toast',
    title: 'Berry French Toast',
    image: require('../../assets/recipes/berry-french-toast.webp'),
    description: 'Custardy golden French toast piled with fresh berries.',
    category: 'Breakfast',
    minutes: 20,
    servings: 2,
    calories: 520,
    nutrition: { protein: 18, carbs: 66, fat: 21 },
    difficulty: 'Easy',
    tags: ['Vegetarian', 'Kid friendly'],
    ingredients: [
      { id: 'brioche', name: 'Brioche slices', quantity: 4, unit: '', aisle: 'Bakery' },
      { id: 'egg', name: 'Eggs', quantity: 2, unit: '', aisle: 'Dairy & Eggs' },
      { id: 'milk', name: 'Milk', quantity: 120, unit: 'ml', aisle: 'Dairy & Eggs' },
      { id: 'cinnamon', name: 'Cinnamon', quantity: 1, unit: 'tsp', aisle: 'Pantry' },
      { id: 'butter', name: 'Butter', quantity: 20, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'strawberries', name: 'Strawberries', quantity: 150, unit: 'g', aisle: 'Produce' },
      { id: 'blueberries', name: 'Blueberries', quantity: 100, unit: 'g', aisle: 'Produce' },
      { id: 'maple', name: 'Maple syrup', quantity: 2, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Whisk the eggs, milk and cinnamon in a shallow dish.',
      'Dip the brioche on both sides until soaked.',
      'Fry in the butter for 3 minutes on each side until golden.',
      'Top with the strawberries, blueberries and maple syrup.',
    ],
  },
  {
    id: 'chicken-green-curry',
    title: 'Chicken Green Curry',
    image: require('../../assets/recipes/chicken-green-curry.webp'),
    description: 'Fragrant coconut curry with chicken, green beans and basil.',
    category: 'Dinner',
    minutes: 30,
    servings: 4,
    calories: 520,
    nutrition: { protein: 34, carbs: 16, fat: 36 },
    difficulty: 'Easy',
    tags: ['High protein', 'One pan', 'Comfort food'],
    ingredients: [
      { id: 'chicken-thigh', name: 'Chicken thighs', quantity: 600, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'green-paste', name: 'Thai green curry paste', quantity: 3, unit: 'tbsp', aisle: 'Pantry', note: 'check it has no shrimp paste' },
      { id: 'coconut', name: 'Coconut milk', quantity: 400, unit: 'ml', aisle: 'Pantry' },
      { id: 'green-beans', name: 'Green beans', quantity: 200, unit: 'g', aisle: 'Produce' },
      { id: 'fish-sauce', name: 'Fish sauce', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'lime', name: 'Lime', quantity: 1, unit: '', aisle: 'Produce' },
      { id: 'basil', name: 'Basil', quantity: 1, unit: 'bunch', aisle: 'Produce' },
      { id: 'vegetable-oil', name: 'Vegetable oil', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'rice', name: 'Jasmine rice', quantity: 300, unit: 'g', aisle: 'Pantry' },
    ],
    steps: [
      'Fry the curry paste in the oil for 1 minute.',
      'Cut the chicken into bite-size pieces. Add the chicken and fry for 5 minutes.',
      'Pour in the coconut milk and simmer for 10 minutes, until the chicken is cooked through.',
      'Add the beans and cook for 5 minutes, then stir in the fish sauce, lime juice and basil. Serve with rice.',
    ],
  },
  {
    id: 'margherita-pizza',
    title: 'Pepper Pizza',
    image: require('../../assets/recipes/margherita-pizza.webp'),
    description: 'A blistered, chewy crust with bright tomato, stretchy mozzarella, sweet red pepper and chives.',
    category: 'Dinner',
    minutes: 50,
    servings: 2,
    calories: 910,
    nutrition: { protein: 39, carbs: 105, fat: 37 },
    difficulty: 'Medium',
    tags: ['Vegetarian', 'Kid friendly', 'Comfort food'],
    ingredients: [
      { id: 'pizza-dough', name: 'Pizza dough balls', quantity: 2, unit: 'piece', aisle: 'Bakery', note: '200 g / 7 oz each' },
      { id: 'flour', name: 'All-purpose flour', quantity: 2, unit: 'tbsp', aisle: 'Pantry', note: 'for dusting' },
      { id: 'passata', name: 'Passata', quantity: 200, unit: 'g', aisle: 'Pantry' },
      { id: 'mozzarella', name: 'Mozzarella', quantity: 250, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'red-pepper', name: 'Red pepper', quantity: 1, unit: '', aisle: 'Produce' },
      { id: 'chives', name: 'Chives', quantity: 10, unit: 'g', aisle: 'Produce' },
      { id: 'olive-oil', name: 'Olive oil', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Put a baking tray in the oven. Turn the oven to its highest setting and heat it for 20 minutes.',
      'Dust the table with the flour. Press and stretch each dough ball into a thin circle.',
      'Spread the passata on the dough. Add torn mozzarella and the red pepper, cut into small pieces.',
      'Bake for 8 to 10 minutes until the edges are brown. Scatter with snipped chives and a little olive oil.',
    ],
  },
  {
    id: 'sticky-chicken-wings',
    title: 'Sticky Chicken Wings',
    image: require('../../assets/recipes/sticky-chicken-wings.webp'),
    description: 'Oven-crisp wings in a honey, soy and garlic glaze.',
    category: 'Snacks',
    minutes: 50,
    servings: 4,
    calories: 480,
    nutrition: { protein: 34, carbs: 18, fat: 30 },
    difficulty: 'Easy',
    tags: ['High protein', 'Kid friendly', 'Comfort food'],
    ingredients: [
      { id: 'chicken-wings', name: 'Chicken wings', quantity: 1000, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'baking-powder', name: 'Baking powder', quantity: 2, unit: 'tsp', aisle: 'Pantry' },
      { id: 'honey', name: 'Honey', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'soy-sauce', name: 'Soy sauce', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'garlic', name: 'Garlic cloves', quantity: 3, unit: '', aisle: 'Produce' },
      { id: 'sesame', name: 'Sesame seeds', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'salt', name: 'Salt', quantity: 1, unit: 'tsp', aisle: 'Pantry' },
    ],
    steps: [
      'Turn the oven on to 220°C. Pat the wings dry and toss with the baking powder and salt.',
      'Roast on a rack for 40 minutes, turning once, until crisp and cooked through.',
      'Simmer the honey, soy sauce and garlic for 4 minutes until sticky.',
      'Toss the wings in the glaze and scatter with sesame seeds.',
    ],
  },
  {
    id: 'chicken-biryani',
    title: 'Chicken Biryani',
    image: require('../../assets/recipes/chicken-biryani.webp'),
    description: 'Fragrant layered rice and spiced chicken, slow-cooked in one pot.',
    category: 'Dinner',
    minutes: 90,
    servings: 6,
    calories: 570,
    nutrition: { protein: 36, carbs: 67, fat: 17 },
    difficulty: 'Hard',
    tags: ['One pan', 'High protein', 'Gluten free', 'Comfort food'],
    ingredients: [
      { id: 'basmati', name: 'Basmati rice', quantity: 450, unit: 'g', aisle: 'Pantry' },
      { id: 'chicken-thigh', name: 'Chicken thighs', quantity: 800, unit: 'g', aisle: 'Meat & Fish' },
      { id: 'yogurt', name: 'Greek yogurt', quantity: 200, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'onion', name: 'Onion', quantity: 3, unit: '', aisle: 'Produce' },
      { id: 'biryani-masala', name: 'Biryani masala', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
      { id: 'saffron', name: 'Saffron', quantity: 1, unit: 'pinch', aisle: 'Pantry' },
      { id: 'milk', name: 'Milk', quantity: 3, unit: 'tbsp', aisle: 'Dairy & Eggs', note: 'warm, for the saffron' },
      { id: 'vegetable-oil', name: 'Vegetable oil', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Mix the chicken with the yogurt and biryani masala. Leave it for 30 minutes.',
      'Heat the oil and fry the sliced onions slowly until brown and crispy, keeping half for the top.',
      'Boil the rice for 5 minutes and drain it. In a heavy pot, add layers of chicken, onions and rice.',
      'Soak the saffron in the warm milk and pour it on top. Put the lid on and cook on low heat for 35 minutes, until the chicken is cooked through.',
    ],
  },
  {
    id: 'chocolate-lava-cake',
    title: 'Chocolate Lava Cakes',
    image: require('../../assets/recipes/chocolate-lava-cake.webp'),
    description: 'Little warm cakes with a molten chocolate middle.',
    category: 'Dessert',
    minutes: 25,
    servings: 4,
    calories: 510,
    nutrition: { protein: 9, carbs: 40, fat: 35 },
    difficulty: 'Medium',
    tags: ['Vegetarian'],
    ingredients: [
      { id: 'chocolate', name: 'Dark chocolate', quantity: 150, unit: 'g', aisle: 'Pantry' },
      { id: 'butter', name: 'Butter', quantity: 120, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'egg', name: 'Eggs', quantity: 3, unit: '', aisle: 'Dairy & Eggs' },
      { id: 'sugar', name: 'Sugar', quantity: 90, unit: 'g', aisle: 'Pantry' },
      { id: 'flour', name: 'All-purpose flour', quantity: 40, unit: 'g', aisle: 'Pantry' },
      { id: 'cocoa', name: 'Cocoa powder', quantity: 1, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Turn the oven on to 220°C. Butter four small moulds and dust them with cocoa.',
      'Melt the chocolate and butter together.',
      'Whisk the eggs and sugar until pale, then fold in the chocolate and flour.',
      'Fill the moulds and bake for 12 minutes. Wait 1 minute, then turn out.',
    ],
  },
  {
    id: 'strawberry-cheesecake',
    title: 'Strawberry Cheesecake',
    image: require('../../assets/recipes/strawberry-cheesecake.webp'),
    description: 'Creamy no-bake cheesecake with a glossy strawberry topping. Plus at least 4 hours in the fridge.',
    category: 'Dessert',
    minutes: 30,
    servings: 8,
    calories: 430,
    nutrition: { protein: 7, carbs: 35, fat: 30 },
    difficulty: 'Easy',
    tags: ['Vegetarian', 'Kid friendly'],
    ingredients: [
      { id: 'biscuits', name: 'Digestive biscuits', quantity: 200, unit: 'g', aisle: 'Pantry' },
      { id: 'butter', name: 'Butter', quantity: 90, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'cream-cheese', name: 'Cream cheese', quantity: 500, unit: 'g', aisle: 'Dairy & Eggs' },
      { id: 'icing-sugar', name: 'Icing sugar', quantity: 80, unit: 'g', aisle: 'Pantry' },
      { id: 'cream', name: 'Double cream', quantity: 200, unit: 'ml', aisle: 'Dairy & Eggs' },
      { id: 'strawberries', name: 'Strawberries', quantity: 400, unit: 'g', aisle: 'Produce' },
      { id: 'jam', name: 'Strawberry jam', quantity: 3, unit: 'tbsp', aisle: 'Pantry' },
    ],
    steps: [
      'Crush the digestive biscuits, mix with melted butter and press into a lined tin.',
      'Beat the cream cheese and icing sugar, then add the double cream and whisk until thick.',
      'Spread over the base and chill for at least 4 hours.',
      'Top with halved strawberries tossed in warmed strawberry jam.',
    ],
  },
];

export const getRecipe = (id: string | undefined) => recipes.find((r) => r.id === id);

export const matchesFilter = (recipe: Recipe, tag: FilterTag) => {
  // Checked recipe data says itself what's quick and what fits a diet: used as given.
  if (recipe.source === 'pantry-pop') {
    if (tag === QUICK_FILTER) return recipe.tags.includes('Quick');
    if (tag === 'Vegetarian') return !!recipe.diet?.vegetarian;
    if (tag === 'Vegan') return !!recipe.diet?.vegan;
    if (tag === 'Gluten free') return !!recipe.diet?.glutenFree;
    return recipe.tags.includes(tag);
  }
  if (tag === QUICK_FILTER) return recipe.minutes <= 30;
  // Vegan recipes are vegetarian too.
  if (tag === 'Vegetarian') return recipe.tags.includes('Vegetarian') || recipe.tags.includes('Vegan');
  return recipe.tags.includes(tag);
};

export type GroceryItem = {
  key: string; // ingredient id + unit, so "200 g flour" and "2 flour" stay separate
  name: string;
  quantity: number;
  unit: string;
  aisle: Aisle;
  recipeIds: string[];
  checked: boolean;
  /** Two lines of one recipe added up: shown as "1½ tsp total". */
  total?: boolean;
};

export const initialGroceries: GroceryItem[] = [
  { key: 'egg|', name: 'Eggs', quantity: 6, unit: '', aisle: 'Dairy & Eggs', recipeIds: ['prawn-fried-rice', 'berry-french-toast'], checked: false },
  { key: 'red-pepper|', name: 'Red peppers', quantity: 3, unit: '', aisle: 'Produce', recipeIds: ['cheesy-baked-penne'], checked: true },
  { key: 'basil|bunch', name: 'Basil', quantity: 1, unit: 'bunch', aisle: 'Produce', recipeIds: ['cheesy-baked-penne'], checked: false },
  { key: 'feta|g', name: 'Feta', quantity: 150, unit: 'g', aisle: 'Dairy & Eggs', recipeIds: ['cheesy-baked-penne'], checked: false },
  { key: 'puff-pastry|sheet', name: 'Puff pastry', quantity: 1, unit: 'sheet', aisle: 'Bakery', recipeIds: ['berry-french-toast'], checked: false },
  { key: 'custom-coffee|', name: 'Coffee beans', quantity: 1, unit: '', aisle: 'Other', recipeIds: [], checked: false },
];

export const meals = ['Breakfast', 'Lunch', 'Dinner'] as const;
export type Meal = (typeof meals)[number];
export type DayPlan = Partial<Record<Meal, string>>;
/** Keyed by weekday index, 0 = Monday. */
export type WeekPlan = Record<number, DayPlan>;

export const initialPlan: WeekPlan = {
  0: { Breakfast: 'berry-french-toast', Dinner: 'butter-chicken' },
  1: { Lunch: 'prawn-fried-rice' },
  2: { Breakfast: 'chicken-egg-ramen', Dinner: 'cheesy-baked-penne' },
  4: { Dinner: 'margherita-pizza' },
  5: { Lunch: 'grilled-chicken-skewers', Dinner: 'chicken-biryani' },
};

export const initialFavorites = ['butter-chicken', 'chicken-egg-ramen'];

export type Cookbook = { id: string; name: string; recipeIds: string[] };
export const FAVORITES_ID = 'favorites';
export const initialCookbooks: Cookbook[] = [
  { id: 'cb-gains', name: 'Gains', recipeIds: ['butter-chicken', 'chicken-biryani', 'prawn-fried-rice', 'grilled-chicken-skewers'] },
  { id: 'cb-cozy', name: 'Cozy nights', recipeIds: ['chicken-green-curry', 'margherita-pizza', 'berry-french-toast'] },
];

/** How a cooked meal tasted, picked on the Finish screen. */
export type Rating = 'meh' | 'yum' | 'amazing';
/** One cooked meal. `date` (an ISO time) also identifies the entry. Rating and photo are optional. */
export type CookedEntry = { recipeId: string; date: string; servings: number; rating?: Rating; photo?: string; /** The dish as it was, so the stamp outlives the recipe (lib/cookedDish). */ title?: string; image?: string };
/** Daily goals. `on`: you chose to track them (older saves: on when you changed them from the defaults). */
export type Goals = { calories: number; protein: number; on?: boolean };
/** True when daily goals should show (you turned them on, or changed them before `on` existed). */
export const goalsOn = (g: Goals) => g.on ?? (g.protein !== 140 || g.calories !== 2200);
export const defaultGoals: Goals = { calories: 2200, protein: 140 };
export type Units = 'metric' | 'us';

/** How the buddy should talk about a recipe. */
export const recipeKind = (r: Recipe) =>
  r.category === 'Dessert' ? 'recipeTreat' : r.nutrition.protein >= 30 ? 'recipeHighProtein' : r.calories < 400 ? 'recipeLight' : 'recipeComfort';
