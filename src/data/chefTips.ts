/**
 * Chef tips for the after-cook bonus, matched to a recipe's main ingredient (see mainIngredient in
 * lib/bonus.ts). 'any' tips fit every recipe. Short, practical, true.
 */
export type TipKey = 'chicken' | 'rice' | 'pasta' | 'egg' | 'potato' | 'tomato' | 'mushroom' | 'cheese' | 'pastry' | 'chocolate' | 'pepper' | 'any';

const chicken = /\bchicken\b/;
const rice = /\brice\b(?! (vinegar|wine|noodle|paper|flour))/;
const pasta = /\b(pasta|spaghetti|penne|linguine|fusilli|rigatoni|tagliatelle|fettuccine|macaroni|orzo)\b/;
const cheese = /\b(cheese|parmesan|feta|mozzarella|cheddar)\b/;
const stove = /\b(sear|fry|brown|pan|skillet)\b/;

/** `when`: the cooking step (lower case) is about the same thing, so the tip may show on it. None: never on a step. */
export const chefTips: { key: TipKey; tip: string; when?: (s: string) => boolean }[] = [
  { key: 'chicken', tip: 'Pat chicken dry before it hits the pan: dry meat browns, wet meat steams.', when: (s) => /\badd the chicken\b[^.]*\bfry\b|\b(sear|fry|brown) the chicken\b/.test(s) },
  { key: 'chicken', tip: 'Let cooked chicken rest for 5 minutes before slicing. The juices stay inside.', when: (s) => /lift out[^.]*chicken[^.]*slice|chicken[^.]*\brest\b/.test(s) },
  { key: 'chicken', tip: 'Chicken thighs forgive overcooking far more than breasts. Great for busy nights.', when: (s) => /chicken thigh/.test(s) },
  { key: 'rice', tip: 'Day-old rice fries best: it’s drier, so the grains stay separate instead of turning mushy.', when: (s) => rice.test(s) && /\b(fry|fried)\b/.test(s) },
  { key: 'rice', tip: 'Rinse rice until the water runs almost clear for fluffier grains.', when: (s) => rice.test(s) && /\b(rinse|wash)/.test(s) },
  { key: 'rice', tip: 'Leave rice lid-on for 10 minutes after cooking. The steam finishes the job.', when: (s) => rice.test(s) && /\b(lid|cover|simmer|steam)/.test(s) },
  { key: 'pasta', tip: 'Salt pasta water until it tastes like a mild soup. It’s your only chance to season the pasta itself.', when: (s) => pasta.test(s) && /\bboil|salted water/.test(s) },
  { key: 'pasta', tip: 'Save a mug of pasta water. Its starch turns any sauce silky.', when: (s) => pasta.test(s) && /\b(drain|water)/.test(s) },
  { key: 'pasta', tip: 'Finish pasta in the pan with the sauce for the last minute, so it soaks up the flavor.', when: (s) => pasta.test(s) && /\bsauce/.test(s) },
  { key: 'egg', tip: 'Eggs keep cooking off the heat. Take them off when they look a touch underdone.', when: (s) => /\beggs?\b/.test(s) && /\b(scramble|poach|fry|boil)\b/.test(s) },
  { key: 'egg', tip: 'Room-temperature eggs mix more evenly into batters and doughs.', when: (s) => /\beggs?\b/.test(s) && /\b(batter|dough|flour|sugar)\b/.test(s) },
  { key: 'potato', tip: 'Start potatoes in cold salted water so they cook evenly to the middle.', when: (s) => /\bpotato/.test(s) && /\bboil/.test(s) },
  { key: 'potato', tip: 'For crispy roast potatoes, shake them in the pan after boiling to rough up the edges.', when: (s) => /\bpotato/.test(s) && /\b(roast|oven|bake)/.test(s) },
  { key: 'tomato', tip: 'A pinch of sugar takes the sharp edge off a tomato sauce that tastes too acidic.', when: (s) => /\btomatoes\b|passata|tomato sauce/.test(s) && /\b(sauce|simmer)/.test(s) },
  { key: 'tomato', tip: 'Cook tomato paste for a minute in the oil before adding liquid. It turns sweeter and deeper.', when: (s) => /tomato paste/.test(s) },
  { key: 'mushroom', tip: 'Don’t crowd mushrooms in the pan. Give them room and they’ll brown instead of sweat.', when: (s) => /mushroom/.test(s) && stove.test(s) },
  { key: 'mushroom', tip: 'Wipe mushrooms with a damp cloth rather than soaking them: they drink up water.', when: (s) => /mushroom/.test(s) && /\b(clean|wash|wipe|slice|chop)/.test(s) },
  { key: 'cheese', tip: 'Take cheese off the heat before stirring it into sauce, or it can turn grainy.', when: (s) => cheese.test(s) && /\bsauce/.test(s) },
  { key: 'cheese', tip: 'Grate hard cheese finely and it melts into a sauce in seconds.', when: (s) => /parmesan|\bgrate/.test(s) && cheese.test(s) },
  { key: 'pastry', tip: 'Keep pastry cold until it goes in the oven. Cold butter makes the flaky layers.', when: (s) => /\bpastry\b|pie crust/.test(s) },
  { key: 'pastry', tip: 'Brush pastry with beaten egg for a deep golden shine.', when: (s) => /\bpastry\b|pie crust/.test(s) && /\b(brush|bake|oven)/.test(s) },
  { key: 'chocolate', tip: 'Melt chocolate gently in short bursts and stir between them. It scorches easily.', when: (s) => /chocolate/.test(s) && /\bmelt/.test(s) },
  { key: 'chocolate', tip: 'A tiny pinch of salt makes chocolate taste more chocolatey.', when: (s) => /chocolate/.test(s) && /\b(salt|melt|mix|stir|fold)/.test(s) },
  { key: 'pepper', tip: 'Charring peppers until black, then covering them for 10 minutes, makes the skins slip off.', when: (s) => /\bpeppers\b|bell pepper/.test(s) && /\b(char|roast|grill|blister)/.test(s) },
  { key: 'any', tip: 'Read the whole recipe once before you start. You just did it the pro way in Get ready!' },
  { key: 'any', tip: 'Taste as you go and season in small amounts: you can always add, never take away.', when: (s) => /\bto taste\b|\btaste (and|for|it|the)\b/.test(s) },
  { key: 'any', tip: 'A squeeze of lemon at the end wakes up almost any savory dish.', when: (s) => /\blemon\b/.test(s) && /\b(serve|finish|squeeze|drizzle)/.test(s) },
  { key: 'any', tip: 'Heat the pan before the oil, and the oil before the food, for less sticking.', when: (s) => /\b(pan|skillet|wok)\b/.test(s) && /\boil\b/.test(s) && !/\b(oven|bake|baking)\b/.test(s) },
  { key: 'any', tip: 'A sharp knife is safer than a blunt one: it goes where you aim it.', when: (s) => /\b(chop|slice|dice|mince)\b/.test(s) },
  { key: 'any', tip: 'Clean as you cook and the washing up is half done by the time you eat.', when: (s) => /\bmeanwhile\b/.test(s) },
];
