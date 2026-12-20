/**
 * Where every recipe photo came from. Rules: only Unsplash or Pexels (free for commercial use),
 * never TikTok, YouTube, Instagram, Google Images or recipe blogs. One entry per photo the owner approved
 * (docs/photo-picks-overhead.json); the Photo credits screen (Settings) lists them all.
 */
export type PhotoCredit = {
  recipeId: string;
  /** The photo's page on Unsplash or Pexels. */
  url: string;
  photographer: string;
  site: 'Unsplash' | 'Pexels';
  license: 'Unsplash License' | 'Pexels License';
};

export const photoCredits: PhotoCredit[] = [
  { recipeId: 'crispy-beef-tacos', url: 'https://unsplash.com/photos/close-up-photography-of-food-JiRSy0GfqPA', photographer: 'Tai\'s Captures', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'hot-honey-chicken-burger', url: 'https://unsplash.com/photos/a-chicken-sandwich-on-a-plate-next-to-a-basket-of-fries-8JklXjB2X3w', photographer: 'Hybrid Storytellers', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'salmon-poke-bowl', url: 'https://unsplash.com/photos/a-bowl-of-food-Jdj8oGeu0h8', photographer: 'Azzedine Rouichi', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'creamy-tomato-chicken', url: 'https://unsplash.com/photos/chicken-with-tomatoes-and-basil-Wd00iFID5aI', photographer: 'Rodrigo Rodrigues | WOLF Λ R T', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'double-smash-burger', url: 'https://unsplash.com/photos/double-cheeseburger-with-pickles-pu6b4yIlQF4', photographer: 'Eiliv Aceron', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'honey-glazed-salmon', url: 'https://unsplash.com/photos/cooked-food-on-white-ceramic-plate-Iq0rbPBXJ8Y', photographer: 'jeff ahmadi', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'fresh-tomato-basil-pasta', url: 'https://unsplash.com/photos/penne-pasta-with-tomato-sauce-dinner-ogzTpp9c7I4', photographer: 'Zoshua Colah', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'hot-honey-salmon-bowl', url: 'https://unsplash.com/photos/vegetable-salad-on-blue-ceramic-bowl-dcUigR5qrD4', photographer: 'Anton Jansson', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'greek-salad', url: 'https://unsplash.com/photos/fruit-salad-x__khjVPkjU', photographer: 'Jacques Bopp', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'shakshuka', url: 'https://unsplash.com/photos/stainless-steel-fork-on-brown-ceramic-plate-422N7Nwq5XY', photographer: 'Yoav Aziz', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chilli-oil-dumplings', url: 'https://unsplash.com/photos/delicious-asian-dumplings-with-herbs-and-spices-NxEUXcWd01w', photographer: 'YunFengQ', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chicken-avocado-salad', url: 'https://unsplash.com/photos/lunch-salad-with-grilled-chicken-V28QZvn0enw', photographer: 'Alimentos Fotogénicos', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'three-cheese-toastie', url: 'https://unsplash.com/photos/a-person-is-holding-a-piece-of-food-in-their-hand-9bsNSwZZMN8', photographer: 'Jay Gajjar', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'berry-acai-bowl', url: 'https://unsplash.com/photos/red-strawberries-and-blue-berries-on-white-ceramic-bowl-uzdfBCKwKTk', photographer: 'Eiliv Aceron', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'runny-eggs-toast', url: 'https://unsplash.com/photos/bread-with-green-vegetable-on-white-ceramic-plate-oNVQNxk2U6E', photographer: 'Adam Bartoszewicz', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'tomato-mozzarella-gnocchi', url: 'https://unsplash.com/photos/a-bowl-of-food-bqs2XoayCt8', photographer: 'Max Griss', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'korean-fried-chicken', url: 'https://unsplash.com/photos/cooked-food-p57xcIEhYFs', photographer: 'Do mee', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chicken-birria-tacos', url: 'https://unsplash.com/photos/person-holding-brown-sauce-in-brown-sauce-6XjMZAiEUSI', photographer: 'Hybrid Storytellers', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'blueberry-pancakes', url: 'https://unsplash.com/photos/pancakes-with-blueberries-on-white-ceramic-plate-s8iYlK9ByQE', photographer: 'Adam Bartoszewicz', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'seared-garlic-steak', url: 'https://unsplash.com/photos/a-plate-of-food-DaoR6xF7evI', photographer: 'Moise M', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'cheesy-baked-penne', url: 'https://unsplash.com/photos/baked-penne-pasta-with-melted-cheese-Zm4Q_6TyUlg', photographer: 'Mohammad Fahim', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chicken-egg-ramen', url: 'https://unsplash.com/photos/a-plate-of-food-ESPJ0lqQ8VQ', photographer: 'Yuika Takamura', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'prawn-fried-rice', url: 'https://unsplash.com/photos/a-white-plate-topped-with-rice-and-shrimp-GMDpBduDMzg', photographer: 'Jun Ohashi', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'butter-chicken', url: 'https://unsplash.com/photos/creamy-and-delicious-chicken-tikka-masala-bz1UuCW-M68', photographer: 'Imad 786', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'grilled-chicken-skewers', url: 'https://unsplash.com/photos/a-close-up-of-food-on-a-grill-with-cucumbers-_wDfBXHIjtY', photographer: 'Mario Verduzco', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'berry-french-toast', url: 'https://unsplash.com/photos/a-plate-of-food-tG_NRn2LwW8', photographer: 'Brett Wharton', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chicken-green-curry', url: 'https://unsplash.com/photos/a-bowl-of-soup-with-a-spoon-in-it-JTTxGQaFZKw', photographer: 'You Le', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'margherita-pizza', url: 'https://unsplash.com/photos/round-pizza-UxRhrU8fPHQ', photographer: 'Nicolás Perondi', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'sticky-chicken-wings', url: 'https://unsplash.com/photos/a-close-up-of-a-plate-of-food-with-chicken-wings-BaKVa_SIs2s', photographer: 'Karyna Panchenko', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chicken-biryani', url: 'https://unsplash.com/photos/fried-rice-and-chicken-on-plate-OBsHfa-LI5I', photographer: 'Jude Silva', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'chocolate-lava-cake', url: 'https://unsplash.com/photos/round-baked-cake-on-plate-1su-ueyLoe0', photographer: 'Taylor Kiser', site: 'Unsplash', license: 'Unsplash License' },
  { recipeId: 'strawberry-cheesecake', url: 'https://unsplash.com/photos/dessert-on-plate-alo1EspH-ec', photographer: 'Diliara Garifullina', site: 'Unsplash', license: 'Unsplash License' },
];
