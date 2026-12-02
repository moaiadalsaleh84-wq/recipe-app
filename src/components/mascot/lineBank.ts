/**
 * Everything the fox says, by situation. Each line is written for what's actually happening (the
 * dish, how many things are at home, the streak, how long you were away), in his voice: warm,
 * funny, a bit clumsy, your biggest fan. He says "we" and shares the wins. He never guilt-trips.
 *
 *   foxLine('tonightPick', vars, seed)   one line, the same for the same seed (safe in render)
 *   foxLineNow('tapped', vars)           a fresh random line, never the same twice in a row
 *
 * A line can need some facts (`when`); it's only picked when they're there.
 */
import { DEFAULT_FOX_NAME } from '../../data/onboarding.ts';

export type LineVars = {
  /** The fox's name. */
  fox?: string;
  /** Your first name. */
  you?: string;
  /** The dish's full title ("Chicken Fried Rice"). */
  dish?: string;
  minutes?: number;
  /** Ingredients at home, of how many. */
  have?: number;
  needed?: number;
  streak?: number;
  /** The streak you had before it broke. */
  lost?: number;
  /** Days since you last cooked. */
  days?: number;
  /** The last dish you cooked, and the one you loved most recently. */
  lastDish?: string;
  favorite?: string;
  /** Your longest streak. */
  best?: number;
  /** Items on the list, recipes it covers. */
  count?: number;
  dinners?: number;
  /** A cooking step: its number, and how many there are. */
  step?: number;
  steps?: number;
  /** Where an import comes from ("TikTok"). */
  source?: string;
  hour?: number;
};

type V = Required<Pick<LineVars, 'fox'>> & LineVars;
type Entry = { when?: (v: V) => boolean; say: (v: V) => string };

/** "Chicken Fried Rice" → "fried rice"; "Margherita Pizza" → "pizza"; else the title, lower case. */
export function dishWord(title: string) {
  const t = title.toLowerCase();
  // In order of what the dish really is: "Chicken Fried Rice" is fried rice, not chicken.
  const word = DISH_WORDS.find((w) => t.includes(w));
  return word ?? t;
}
const DISH_WORDS = ['fried rice', 'pizza', 'pasta', 'curry', 'tacos', 'taco', 'burgers', 'burger', 'noodles', 'ramen', 'risotto', 'salad', 'soup', 'stew', 'wraps', 'wrap', 'shawarma', 'gnocchi', 'penne', 'lasagna', 'lasagne', 'dosa', 'steak bites', 'salmon', 'omelette', 'pancakes', 'oats', 'chili', 'dumplings', 'samosas', 'flatbread', 'steak', 'eggs', 'chicken'];
const plural = (w: string) => /[^su]s$/.test(w);
/** "It has" / "they have" for a dish word. */
const has = (w: string) => (plural(w) ? 'have' : 'has');
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const hi = (v: V) => (v.you ? `, ${v.you}` : '');

const LINES = {
  /** First open of the day: a quick hello. */
  greeting: [
    { when: (v) => (v.hour ?? 12) < 11, say: (v) => `Morning${hi(v)}! I already picked dinner. Don’t tell anyone.` },
    { when: (v) => (v.hour ?? 12) < 11, say: () => `Good morning! I’ve been awake since the toaster. Hi!` },
    { when: (v) => (v.hour ?? 12) < 11, say: (v) => `Rise and shine${hi(v)}. Coffee for you, crumbs for me.` },
    { when: (v) => (v.hour ?? 12) >= 11 && (v.hour ?? 12) < 16, say: (v) => `Hey${hi(v)}! I saved you the good spoon.` },
    { when: (v) => (v.hour ?? 12) >= 11 && (v.hour ?? 12) < 16, say: () => `Afternoon! I’ve been thinking about dinner since breakfast.` },
    { when: (v) => (v.hour ?? 12) >= 16, say: (v) => `Evening${hi(v)}! The kitchen missed us.` },
    { when: (v) => (v.hour ?? 12) >= 16, say: () => `You’re here! Perfect timing. My tummy just rumbled.` },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `Day ${v.streak! + 1} of our streak starts now. No pressure. Some pressure.` },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `Our ${v.streak}-day streak says hello. It’s very proud.` },
    { when: (v) => !!v.lastDish, say: (v) => `Still dreaming about that ${dishWord(v.lastDish!)}. Hi, by the way.` },
    { when: (v) => !!v.favorite, say: (v) => `Hi! I put the ${v.favorite} on standby, just in case.` },
    { when: (v) => !!v.dish, say: (v) => `Hello! I have a feeling about ${dishWord(v.dish!)} tonight.` },
    { say: (v) => `It’s me, ${v.fox}! I was hoping you’d come by.` },
    { say: () => `Hi hi hi! Sorry. Hi. I’m calm now.` },
    { say: (v) => `${v.fox} reporting for kitchen duty!` },
    { say: () => `Welcome back to our tiny kitchen club.` },
    { say: () => `Oh good, you’re here. I can’t reach the top shelf.` },
  ],

  /** Tonight's pick on Home. */
  tonightPick: [
    { when: (v) => !!v.dish && v.favorite === v.dish, say: (v) => `You loved the ${v.dish}. Again tonight? I’m not judging. I’m drooling.` },
    { when: (v) => !!v.dish && !!v.favorite && v.favorite !== v.dish, say: (v) => `You loved the ${v.favorite}. Tonight, let’s find a new favorite: ${dishWord(v.dish!)}.` },
    { when: (v) => !!v.lastDish && v.lastDish !== v.dish, say: (v) => `After that ${dishWord(v.lastDish!)}, ${dishWord(v.dish!)} feels right. Trust my nose.` },
    { when: (v) => v.needed! > 0 && v.have === v.needed, say: (v) => `All ${v.needed} things for the ${dishWord(v.dish!)} are at home. It’s fate.` },
    { when: (v) => v.needed! > 0 && v.have === v.needed, say: (v) => `We have everything for ${dishWord(v.dish!)}. Zero shopping. I love us.` },
    { when: (v) => !!v.have && v.have > 0 && v.have < v.needed!, say: (v) => `${v.have} of ${v.needed} at home already. We’re ${Math.round((v.have! / v.needed!) * 100)}% of the way to ${dishWord(v.dish!)}.` },
    { when: (v) => !!v.have && v.have > 0 && v.have < v.needed!, say: (v) => `You’ve got ${v.have} of the ${v.needed} things. I’ll list the rest, you bring the bag.` },
    { when: (v) => !!v.have && v.needed! - v.have! <= 2 && v.have < v.needed!, say: (v) => `Only ${v.needed! - v.have!} ${v.needed! - v.have! === 1 ? 'thing' : 'things'} to grab and ${dishWord(v.dish!)} is ours.` },
    { when: (v) => v.have === 0 && v.needed! > 0, say: (v) => `${v.dish}! I’ll write the shopping list, you hold my paw.` },
    { when: (v) => v.have === 0 && v.needed! > 0, say: (v) => `The fridge says no, but my heart says ${dishWord(v.dish!)}. Quick shop?` },
    { when: (v) => !!v.minutes && v.minutes <= 20, say: (v) => `${v.dish} in ${v.minutes} minutes. Faster than delivery. Barely.` },
    { when: (v) => !!v.minutes && v.minutes <= 30, say: (v) => `${v.minutes} minutes to ${dishWord(v.dish!)}. I’ll set the table. Badly.` },
    { when: (v) => !!v.minutes && v.minutes > 45, say: (v) => `${v.dish} takes ${v.minutes} min. Worth every single one. I checked.` },
    { when: (v) => !!v.streak && v.streak > 0, say: (v) => `${dishWord(v.dish!)} would make it day ${v.streak! + 1} of our streak. Just saying.` },
    { when: (v) => /pizza/i.test(v.dish ?? ''), say: () => `Pizza night! I’ve been stretching. For the dough. And me.` },
    { when: (v) => /curry|chicken/i.test(v.dish ?? ''), say: (v) => `${v.dish} tonight? My whiskers are tingling.` },
    { when: (v) => /rice|noodle|ramen/i.test(v.dish ?? ''), say: (v) => `${v.dish}! I promise not to eat it straight from the pan.` },
    { when: (v) => /salad|bowl/i.test(v.dish ?? ''), say: (v) => `${v.dish}: crunchy, fresh, and I get the crunchy bits.` },
    { when: (v) => !!v.dish, say: (v) => `I picked ${v.dish} for us. Tap shuffle if I got it wrong.` },
    { say: () => 'I’ve got a dinner idea. Want to see?' },
    { say: () => 'Dinner plans? I have opinions. Tasty ones.' },
    { when: (v) => !!v.dish, say: (v) => `The ${dishWord(v.dish!)} ${has(dishWord(v.dish!))} been waiting for you all day.` },
    { when: (v) => !!v.dish, say: (v) => `${v.dish}. That’s the plan. My tummy already agreed.` },
  ],

  /** Tapping the fox. */
  tapped: [
    { say: () => 'Hehe, that tickles!' },
    { say: () => 'Boop! Right back at you.' },
    { say: () => 'Careful, I bruise like a banana.' },
    { say: () => 'Is it dinner yet? Asking for me.' },
    { say: () => 'You found my favorite spot.' },
    { say: () => 'I was practicing my pose!' },
    { say: () => 'Snack break? No? Okay.' },
    { say: () => 'Hi! Hello! Hi again!' },
    { say: (v) => `${v.fox} at your service. Mostly.` },
    { say: (v) => (v.you ? `${v.you}! My favorite human.` : 'My favorite human!') },
    { say: () => 'I licked the spoon. Don’t tell.' },
    { say: () => 'Fun fact: I can’t whistle. Or cook. Teach me?' },
    { say: () => 'My tail is fluffier today. I checked.' },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `Our ${v.streak}-day streak! I tell everyone.` },
    { when: (v) => !!v.dish, say: (v) => `Did someone say ${dishWord(v.dish!)}?` },
    { say: () => 'Poke me again and I’ll do a spin. Probably.' },
  ],

  /** Five fast taps. */
  dizzy: [
    { say: () => 'Whoa… the kitchen is spinning.' },
    { say: () => 'Too many boops! I see three of you.' },
    { say: () => 'I need to sit down. Next to a snack.' },
    { say: () => 'Which way is the fridge? All of them?' },
    { say: () => 'My ears are doing a little dance. Stop it.' },
  ],

  /** Cooking: on a step. */
  cookingStep: [
    { when: (v) => !!v.step && v.step === 1, say: () => 'Step one! Apron on? Mine’s imaginary.' },
    { when: (v) => !!v.step && !!v.steps && v.step === v.steps, say: () => 'Last step! I can smell victory. And garlic.' },
    { when: (v) => !!v.step && !!v.steps && v.step === v.steps - 1, say: () => 'Almost there. Don’t look at the dishes yet.' },
    { when: (v) => !!v.step && !!v.steps && v.step > v.steps / 2 && v.step < v.steps - 1, say: (v) => `Step ${v.step} of ${v.steps}. We’re past the halfway mark!` },
    { when: (v) => !!v.step && !!v.steps, say: (v) => `${v.steps! - v.step!} steps to go. You’re doing great.` },
    { when: (v) => !!v.dish, say: (v) => `This ${dishWord(v.dish!)} is going to be so good.` },
    { when: (v) => !!v.dish, say: (v) => `Smells like ${dishWord(v.dish!)} in here. Or is it me?` },
    { say: () => 'Look at you go, chef!' },
    { say: () => 'Stirring is my cardio.' },
    { say: () => 'Take your time. The pan isn’t going anywhere.' },
    { say: () => 'I’m on taste duty. Very important job.' },
    { say: () => 'You chop, I cheer. Teamwork!' },
    { say: () => 'If it sizzles, we’re winning.' },
    { say: () => 'Nobody saw that spill. I covered it with my tail.' },
    { say: () => 'Breathe. Read the step. You’ve got this.' },
    { say: () => 'I wrote “taste it” on every step. It’s a lifestyle.' },
  ],

  /** Finished: dinner's served. */
  finished: [
    { when: (v) => !!v.dish, say: (v) => `We made ${v.dish}! Well, you did. I supervised.` },
    { when: (v) => !!v.dish, say: (v) => `${v.dish}, done. I’d give it a 10. I’m biased.` },
    { when: (v) => !!v.dish, say: (v) => `That ${dishWord(v.dish!)} looks like a cookbook photo.` },
    { when: (v) => !!v.minutes, say: (v) => `${v.minutes} minutes well spent. Takeout who?` },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `Dinner done and our streak is ${v.streak} days. We did it!` },
    { when: (v) => !!v.count && v.count === 1, say: () => 'Our very first dinner together! I’m framing this.' },
    { when: (v) => !!v.count && v.count > 1, say: (v) => `Dinner number ${v.count} for us. Look how far we’ve come.` },
    { say: () => 'We did it! High paw!' },
    { say: () => 'Chef’s kiss. Fox’s kiss. Both.' },
    { say: () => 'Plate it, snap it, eat it. In that order.' },
    { say: () => 'I’m so proud I could do a cartwheel. I can’t, but still.' },
    { say: () => 'The kitchen survived! And it smells amazing.' },
    { say: () => 'Somebody give this chef a medal. Oh wait, I can.' },
    { say: () => 'Best part of my day. Easily.' },
    { say: () => 'I’d clap, but my paws are sticky.' },
  ],

  /** The streak grew. */
  streakExtended: [
    { when: (v) => v.streak === 1, say: () => 'Day one of our streak! Same time tomorrow? I’ll bring the appetite.' },
    { when: (v) => v.streak === 2, say: () => 'Two days in a row! That’s a pattern. I love patterns.' },
    { when: (v) => !!v.streak && v.streak > 1 && v.streak === v.best, say: (v) => `${v.streak} days! Our longest streak ever. I need a moment.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `Our ${v.streak}-day streak! I’m telling the whole fridge.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `${v.streak} dinners in a row. We’re basically a cooking show.` },
    { when: (v) => !!v.streak && v.streak > 2, say: (v) => `Day ${v.streak}! My tail hasn’t stopped wagging.` },
    { when: (v) => !!v.streak && v.streak > 1, say: (v) => `That’s ${days(v.streak!)} of real dinners. We did that!` },
    { when: (v) => !!v.dish, say: (v) => `The ${dishWord(v.dish!)} kept our streak alive. Hero dish.` },
    { say: () => 'I knew you’d cook! Same time tomorrow?' },
    { say: () => 'Streak +1! I did a little dance. Nobody saw.' },
    { say: () => 'We keep showing up. That’s the whole secret.' },
    { say: () => 'Another day, another dinner. Look at us go!' },
    { say: () => 'The flame grows! I’m keeping it warm for tomorrow.' },
    { say: () => 'Our streak is getting chunky. Like me after dinner.' },
    { say: () => 'You + me + dinner = unstoppable.' },
  ],

  /** After 8 pm, the streak not safe yet. Pleading, but kind. */
  streakAtRisk: [
    { when: (v) => !!v.streak, say: (v) => `Our ${v.streak}-day streak is getting nervous. Even eggs on toast counts.` },
    { when: (v) => !!v.streak, say: (v) => `${days(v.streak!)} in a row. Want to make it ${v.streak! + 1}? Something tiny is fine.` },
    { when: (v) => !!v.streak && v.streak >= 5, say: (v) => `${v.streak} days is a lot of love. Let’s give it one more?` },
    { when: (v) => !!v.favorite, say: (v) => `How about the ${v.favorite}? You loved it. Or toast. Toast is great.` },
    { say: () => 'Still time! Fifteen minutes and a pan. I’ll hold the spatula.' },
    { say: () => 'A quick dinner keeps our flame going. I believe in us.' },
    { say: () => 'Tired? Leftovers count too. I won’t tell.' },
    { say: () => 'No fancy stuff needed. Just something warm.' },
    { say: () => 'I saved you three quick dinners. Pick one?' },
    { say: () => 'Midnight is a while away. We’ve got this.' },
    { say: () => 'Even a sandwich has a beautiful soul.' },
    { say: () => 'Busy day? Totally fine. Something small still counts.' },
    { say: () => 'I’ll be right here, being very patient. Very, very patient.' },
    { say: () => 'Our streak would love a snack. So would I.' },
    { say: () => 'One small dinner, one big happy fox.' },
  ],

  /** The streak broke (it happens). Sad but forgiving, never guilt. */
  streakBroken: [
    { when: (v) => !!v.lost && v.lost > 1, say: (v) => `Our ${v.lost}-day streak took a nap. Totally fine. Naps are good.` },
    { when: (v) => !!v.lost && v.lost > 1, say: (v) => `${v.lost} days was amazing. Let’s start a new one tonight?` },
    { when: (v) => !!v.best && v.best > 2, say: (v) => `Our best is ${v.best} days. I bet we can beat it.` },
    { say: () => 'The streak reset. You didn’t. Let’s go again.' },
    { say: () => 'Life happens. The kitchen’s still here, and so am I.' },
    { say: () => 'New streak, who dis? Day one starts tonight.' },
    { say: () => 'I kept the pan warm for you. Metaphorically.' },
    { say: () => 'No worries. I counted sheep instead. Lost count at 4.' },
    { say: () => 'Missed a day? Me too. I was napping. Fresh start!' },
    { say: () => 'Streaks come and go. Dinners with you are forever.' },
    { say: () => 'A small dinner tonight and we’re back on track.' },
    { say: () => 'Back to day one, which is honestly my favorite day.' },
    { say: () => 'Zero is just a cozy number. Let’s make it one.' },
    { say: () => 'Ready when you are. No rush. A little rush.' },
    { say: () => 'Every great chef has a reset button. This is ours.' },
  ],

  /** Away for a few days. Warm, no guilt. */
  welcomeBack: [
    { when: (v) => !!v.days && v.days >= 3, say: (v) => `${v.days} days without you is a long time for a fox. Welcome back!` },
    { when: (v) => !!v.days && v.days >= 3, say: (v) => `You’re back! I counted. ${days(v.days!)}. Not that I was counting.` },
    { when: (v) => !!v.days && v.days >= 7, say: () => 'Over a week! I reorganized the spice rack twice. Hi!' },
    { when: (v) => !!v.lastDish, say: (v) => `Last time we made ${v.lastDish}. Feels like forever!` },
    { when: (v) => !!v.favorite, say: (v) => `Welcome back! Want the ${v.favorite} again? You loved it.` },
    { when: (v) => !!v.you, say: (v) => `${v.you}! You’re here! I’m doing my happy wiggle.` },
    { say: () => 'You came back! I knew you would.' },
    { say: () => 'Welcome home. I kept your spot warm.' },
    { say: () => 'Missed you! The kitchen was so quiet.' },
    { say: () => 'Hello again! Let’s ease in with something easy.' },
    { say: () => 'No catching up needed. Let’s just cook tonight.' },
    { say: () => 'I saved you a simple one. Zero pressure.' },
    { say: () => 'Oh, it’s you! Best surprise of the week.' },
    { say: () => 'Back for more? I like your style.' },
    { say: () => 'I practiced my welcome dance. Here it is: *wiggle*.' },
  ],

  /** A long grocery list. */
  longList: [
    { when: (v) => !!v.count, say: (v) => `${v.count} things! Are we feeding a village?` },
    { when: (v) => !!v.count, say: (v) => `${v.count} items. I’ll carry the light ones. Like the parsley.` },
    { when: (v) => !!v.dinners && v.dinners > 1, say: (v) => `${v.count} items for ${v.dinners} dinners. Efficient! I’m impressed.` },
    { when: (v) => !!v.dish, say: (v) => `All of this for ${dishWord(v.dish!)}? Worth it.` },
    { say: () => 'That’s a big list. I brought snacks for the trip.' },
    { say: () => 'Deep breath. Aisle by aisle. We’ve got this.' },
    { say: () => 'I may need a second bag. And a nap.' },
    { say: () => 'Big shop energy! Let’s be fast like ninjas.' },
    { say: () => 'Pro tip: tick as you go. It feels amazing.' },
    { say: () => 'My paws are ready. My legs are not.' },
    { say: () => 'This list has more items than I have whiskers.' },
    { say: () => 'Grouped by aisle, so we zig and never zag.' },
    { say: () => 'Let’s split up. I’ll take the snack aisle.' },
    { say: () => 'Cart, check. Courage, check. Let’s go!' },
    { say: () => 'Long list, short trip. That’s the plan.' },
  ],

  /** A short grocery list. */
  shortList: [
    { when: (v) => !!v.count, say: (v) => `Just ${v.count} ${v.count === 1 ? 'thing' : 'things'}. In and out like a ninja.` },
    { say: () => 'Short list. I like it.' },
    { say: () => 'A quick trip! I’ll wait by the door.' },
    { say: () => 'Easy one. We could do this in slippers.' },
    { say: () => 'Tiny list, big dinner energy.' },
  ],

  /** Everything ticked. Relieved. */
  listDone: [
    { when: (v) => !!v.count, say: (v) => `All ${v.count} bought! We survived the store.` },
    { when: (v) => !!v.dinners && v.dinners > 0, say: (v) => `${v.dinners} ${v.dinners === 1 ? 'dinner' : 'dinners'} covered. I can finally breathe.` },
    { when: (v) => !!v.dish, say: (v) => `Everything for the ${dishWord(v.dish!)} is home. Let’s cook!` },
    { say: () => 'Done! Don’t forget the bags in the car.' },
    { say: () => 'Phew. I need to sit on a bag for a minute.' },
    { say: () => 'We did it! The fridge is going to be so happy.' },
    { say: () => 'Shopping: defeated. Dinner: next.' },
    { say: () => 'Every box ticked. That’s my favorite feeling.' },
    { say: () => 'Mission complete. Snack time? Snack time.' },
    { say: () => 'You shop like a pro. I mostly watched.' },
    { say: () => 'Not one thing forgotten. Legendary.' },
    { say: () => 'The list is empty and my heart is full.' },
    { say: () => 'Bags in, feet up. Well done, team.' },
    { say: () => 'Store: 0, us: 1.' },
    { say: () => 'I’d high-five you, but my paws are full of bags.' },
  ],

  /** Import running. */
  importWorking: [
    { when: (v) => !!v.source, say: (v) => `Reading the ${v.source} video… I’m a very fast reader.` },
    { when: (v) => !!v.source, say: (v) => `Watching it on ${v.source} at 2× speed. Taking notes!` },
    { say: () => 'Writing down every ingredient. My handwriting is terrible.' },
    { say: () => 'Hold on, measuring the pinches of salt.' },
    { say: () => 'Studying hard! Almost there.' },
    { say: () => 'Turning that video into a real recipe. Magic, basically.' },
    { say: () => 'Counting the steps. One, two… I lost count. Again.' },
    { say: () => 'Looking for the amounts they didn’t say out loud.' },
    { say: () => 'Paws on the keyboard. This won’t take long.' },
    { say: () => 'I’m crediting the creator, as one should.' },
    { say: () => 'Finding the good photo. The one without a thumb.' },
    { say: () => 'Translating “a bit of this” into grams.' },
    { say: () => 'Ooh, this one looks tasty already.' },
    { say: () => 'Almost done! Polishing the steps.' },
    { say: () => 'Keep browsing if you like. I’ll tell you when it’s ready.' },
  ],

  /** Import failed. Clumsy, never blaming you. */
  importFailed: [
    { when: (v) => !!v.source, say: (v) => `${v.source} didn’t let me in. I tripped over the link.` },
    { say: () => 'Oops. I dropped that one. Try again?' },
    { say: () => 'I couldn’t find a recipe in there. Just vibes.' },
    { say: () => 'The video was shy. Maybe paste the caption?' },
    { say: () => 'That link confused me. It happens. A lot.' },
    { say: () => 'My paws slipped. Let’s give it another go.' },
    { say: () => 'No recipe found. I checked twice. And under the sofa.' },
    { say: () => 'Hmm, no luck. Is the post public?' },
    { say: () => 'I got lost on the way. Shall we try again?' },
    { say: () => 'That one didn’t work, but we can write it in ourselves.' },
    { say: () => 'Oops, I read the comments instead of the recipe.' },
    { say: () => 'The internet hiccuped. Or I did.' },
    { say: () => 'Not your fault! Some links just won’t open up.' },
    { say: () => 'I’ll be honest: I have no idea what happened.' },
    { say: () => 'Let’s try a different link. I’m ready this time.' },
  ],

  /** Empty states (nothing here yet). */
  empty: [
    { say: () => 'Nothing here yet. Lots of room for good stuff.' },
    { say: () => 'So empty! I could do a cartwheel in here.' },
    { say: () => 'A blank page. My favorite kind of start.' },
    { say: () => 'All quiet. Let’s add something tasty.' },
    { say: () => 'Echo! Echo… nope, just me.' },
    { say: () => 'I swept up. Now let’s fill it.' },
    { say: () => 'Empty, but not for long. I can feel it.' },
    { say: () => 'Nothing yet. One tap and we’re off.' },
    { say: () => 'I looked everywhere. Even behind the toaster.' },
    { say: () => 'This spot is saving itself for something great.' },
    { say: () => 'A fresh start. I brought a spoon, just in case.' },
    { say: () => 'Nothing to see… yet. Dun dun dun.' },
    { say: () => 'Cozy and empty. Like my bowl before dinner.' },
    { say: () => 'Let’s give this place some flavor.' },
    { say: () => 'All clear! Where do we start?' },
  ],
} satisfies Record<string, Entry[]>;

export type Situation = keyof typeof LINES;

/** One line per streak milestone: these days are special, so they each get their own. */
export const MILESTONE_LINES: Record<number, (v: LineVars) => string> = {
  3: () => 'Three days in a row! That’s officially a habit. I looked it up.',
  7: () => 'A whole week of dinners together! I’m tearing up a little. Onion, probably.',
  14: () => 'Two weeks! We’re not cooking anymore, we’re a tradition.',
  30: (v) => `Thirty days, ${v.you ?? 'chef'}! A month of real dinners. I’m writing a song about us.`,
  50: () => 'FIFTY. I had to lie down. We’re legends now.',
  100: () => 'One hundred days. I don’t have words. I have tears and a tiny trophy.',
};

/** Your name and the fox's, known everywhere (kept up to date from the root of the app). */
let shared: LineVars = { fox: DEFAULT_FOX_NAME };
export function setFoxVars(v: LineVars) {
  shared = { ...shared, ...v };
}

function candidates(situation: Situation, vars: LineVars) {
  const v = { ...shared, ...vars, fox: vars.fox ?? shared.fox ?? DEFAULT_FOX_NAME } as V;
  return { v, list: (LINES[situation] as Entry[]).filter((e) => !e.when || e.when(v)) };
}

/** A line can start with a dish word ("pizza would…"): always a capital first letter. */
const cap = (l: string) => (l ? l.charAt(0).toUpperCase() + l.slice(1) : l);

/** A small, stable hash: the same seed picks the same line. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * One line for this situation, chosen by `seed` (e.g. today's date + the dish): stable across
 * re-renders, different on another day or for another dish. Specific lines (that use the facts)
 * come first when there are any.
 */
export function foxLine(situation: Situation, vars: LineVars = {}, seed = ''): string {
  const { v, list } = candidates(situation, vars);
  if (!list.length) return '';
  const specific = list.filter((e) => e.when);
  // Mostly the specific lines, sometimes a general one, so it never feels canned.
  const pool = specific.length && hash(`${seed}:mix`) % 4 !== 0 ? specific : list;
  return cap(pool[hash(`${situation}:${seed}`) % pool.length].say(v));
}

const lastSaid: Partial<Record<Situation, string>> = {};
/** A fresh random line (for taps and events), never the same twice in a row. */
export function foxLineNow(situation: Situation, vars: LineVars = {}): string {
  const { v, list } = candidates(situation, vars);
  const lines = list.map((e) => cap(e.say(v)));
  const pool = lines.length > 1 ? lines.filter((l) => l !== lastSaid[situation]) : lines;
  const line = pool[Math.floor(Math.random() * pool.length)] ?? '';
  lastSaid[situation] = line;
  return line;
}

/** How many lines a situation has (tests). */
export const lineCount = (s: Situation) => LINES[s].length;
export const situations = Object.keys(LINES) as Situation[];
