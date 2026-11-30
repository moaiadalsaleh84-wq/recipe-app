# Pantry Pop dark redesign: what's in the 22 screenshots

The owner's 22 screenshots (30 Nov 2026) are the source of truth. This file lists every screen,
part, state and line of copy in them, so nothing gets missed while building.

Colors: bg `#0E0D0C`, card `#1A1917`, text `#F3EFE8`, secondary `#A39E96`, tertiary `#8E897F`,
divider `rgba(243,239,232,0.14)`, button edge/border `#2E2C29`, primary edge `#A9A296`.
Accents: pink `#FF8FB1` (today / challenge), saffron `#FFC857` (streak), green `#7BD88F` (cooked / at
home / done), sky `#8EC5FF` (timers / freeze), lilac `#C3A6FF` (XP / level), amber `#FFB340`.
Fonts: **Bricolage Grotesque** condensed (~78% width) for big headlines and big numbers. Normal-width
Bricolage for card titles and step text. **IBM Plex Mono** for small UPPERCASE labels, amounts and
times. **Inter** for body text.

## Shared parts

| Part | What it looks like |
| --- | --- |
| Top bar (main tabs) | Big condensed title left; streak pill (saffron flame + number) and XP pill (lilac bolt + number), dark pills, right |
| Tab bar | Home (pink house), Explore (sky compass), Cookbook (saffron book), Plan (green calendar), Groceries (lilac bag). Icons always in their color; active tab sits in a tinted rounded square with a thin border in its color, label white and bold; inactive labels secondary. Thin top divider |
| Primary button | Cream `#F3EFE8`, dark text, radius 14, 4px `#A9A296` bottom edge. Optional mono badge ("+50 XP", lilac text on lilac tint) or right mono text ("7 TO BUY") |
| Secondary button | Dark, 2px `#2E2C29` border, 4px `#2E2C29` bottom edge. Square icon-only version (shuffle, back ‹, share) |
| Selected option button | Pink border and text, dark pink tint, pink bottom edge ("Loved it", "Cheeky") |
| Text button | No box, secondary color ("Actually, let's cook", "Show 8 bought items", "Or browse Explore") |
| Round icon button | Dark circle (X, back ‹, list); on photos: dark translucent circle (back, share, heart) |
| Speech bubble | Dark card, 2px `#2E2C29` border, radius 14–16, tail points at the fox (down, up or right). Optional secondary-colored aside in parentheses |
| Tag chips | Tinted pill with colored text: Italian (saffron), Vegetarian (green), Kids love it (sky) |
| Reward chips | "+100 XP" lilac, "Weeknight hero badge" saffron, "Level 5" green, "8 items" green, "3 dinners covered" sky |
| Mono label | IBM Plex Mono, uppercase, letter-spaced, often colored ("TONIGHT'S PICK" pink) |
| Stats row | 3 columns with vertical dividers, top and bottom divider; colored mono label over a value |
| Pink challenge card | Pink `#FF8FB1` fill, `#C9577D` bottom edge, dark text: "WEEK 48 · CHALLENGE", title, progress (bar + "3/5", or 5 segments) |
| Check circle | Empty: thin grey ring. Done: green filled circle with dark check; the row's text dims |
| Fox | PNG poses only. Perches on, peeks over, or stands on card edges; cut edges hidden behind the card |

## Screens

### 01 Welcome
- Wordmark "pantry pop" (lowercase, bold) centered at the top.
- Bubble (tail down): "Hi! Let's figure out dinner together."
- Fox: hello pose with a wooden spoon, large, centered.
- Headline: "Dinner, sorted."
- Body: "Save recipes from TikTok, plan your week and cook step by step."
- Primary "Get started"; secondary "I already have an account".

### 02 Home (normal)
- Top: lilac avatar circle "M" (opens Profile) left; streak pill "3", XP pill "460", round "+" button right.
- Headline: "What's for dinner, Moaiad?"
- Wide photo card (radius ~16), heart in a dark translucent circle top right.
- Mono pink "TONIGHT'S PICK"; title "Margherita Pizza".
- Meta: "50 min · Easy · ● At home 2 of 5" (dot + "At home" green, "2 of 5" secondary).
- Chips: Italian, Vegetarian, Kids love it.
- Primary "Cook this tonight" + "+50 XP" badge; square secondary shuffle button.
- Bubble (tail right) "Pizza night! You already have 2 of 5 at home." + fox card-peek (head and paws over the challenge card's top edge).
- Pink card: "WEEK 48 · CHALLENGE", "Cook 5 dinners", bar 3/5, "3/5".

### 03 Recipe
- Full-width photo at the top; back (left), share and heart (right) on dark translucent circles.
- "Recipe by @doughdaddy · Watch ›" (creator credit and link).
- Title "Margherita Pizza" (condensed); chips.
- Stats: TIME (sky) "50 min" · CALORIES (pink) "610 kcal" · LEVEL (lilac) "Easy".
- Tabs: Ingredients (active, white, pink underline) · Steps · Nutrition.
- Row: "2 of 5 at home" left; servings stepper "− 4 servings +" right (dark circle buttons, mono).
- Ingredient rows: check circle, mono amount "300 g", name; checked rows show "● At home" green on the right.
- List fades out behind the bottom bar.
- Bottom bar: secondary "🛒 Add 3" (adds the missing ones to Groceries), primary "Start cooking +50 XP".

### 04 Get ready
- X (left), mono center "MARGHERITA PIZZA · GET READY".
- Headline "Before you start"; bubble (tail right) "Put it all on the counter first. Future you will say thanks."; fox chef stirring a pot, top right.
- Rows with check circles:
  - "Preheat oven to 250 °C" / "Takes about 12 min, so do it now" + sky pill "Start 12:00".
  - "Pizza dough" / "300 g · room temperature" (checked), "Crushed tomatoes" / "400 g", "Mozzarella" / "200 g · pat it dry", "Garlic" / "2 cloves", "Fresh basil" / "1 bunch".
- "Tools: baking tray, small pot, grater".
- Primary "Start step 1".

### 05 Cook mode
- X (left), "Margherita Pizza" centered (secondary), list button (right).
- 6-segment progress bar, done segments pink.
- Big pink "03" (condensed) + secondary "/ 06".
- Step text, large: "Spread the sauce, leave a thin border, then tear the mozzarella over the top."
- Ingredient rows: "Mozzarella … 200 g"; "Garlic tomato sauce · from step 2 … All".
- Chef's tip card: dark saffron tint; mono saffron "CHEF'S TIP"; "Pat the mozzarella dry first, unless you like pizza soup. (I learned that the hard way.)" Fox chef-hat peeks from behind the card's left side.
- Timer card: mono sky "OVEN PREHEAT · FROM STEP 1", big mono "11:40", sky progress bar, cream round pause button.
- Bottom: square secondary "‹", primary "Next step".

### 06 Finished ("Dinner's served")
- Photo at the top.
- Mono pink "MARGHERITA PIZZA · FOR 4"; headline "Dinner's served."
- Fox proud serve (wink, pizza plate) standing on the pink card's top edge.
- Pink card: "WEEK 48 · CHALLENGE", "4 of 5 dinners. One to go!", 5 segments (4 filled).
- Stats: TIME (sky) "50 min" · EARNED (lilac) "+50 XP" · MEALS COOKED (green) "24 total".
- "How was it?": Not again · Good · Loved it (selected = pink).
- Bottom: secondary "📷 Add photo", primary "Done".

### 07 Streak +1
- Bubble (tail down): "I knew you'd cook! Same time tomorrow? I'll bring the appetite."
- Fox party pose (hat, party blower) with a soft glow behind.
- Big saffron "4", "day streak" (saffron), "Your longest yet. Leftovers count too."
- Week circles M T W T F S S: cooked = saffron with dark check; today = pink ring; others dark. Mono day letters, today white.
- Square secondary share (sky icon); primary "I'M COMMITTED".

### 08 Challenge complete
- X; fox with a green "#1" foam finger, soft glow.
- Mono pink "WEEK 48 · CHALLENGE COMPLETE"; headline "5 of 5 dinners. Kitchen legend."
- Body "That's five nights you didn't order takeout. I'm framing this."
- Full pink bar; chips "+100 XP", "Weeknight hero badge", "Level 5".
- Primary "Claim reward".

### 09 Streak at risk (evening, nothing cooked today)
- Top bar title "Tonight".
- Card (saffron tint, saffron border): mono saffron "8:04 PM · ENDS AT MIDNIGHT", "Your 3-day streak is getting nervous.", "Even eggs on toast counts. I won't tell." Nervous fox with stopwatch, stepping out over the card's bottom-right edge.
- Mono "RESCUE DINNERS · UNDER 20 MIN"; rows with square photo, title, "15 min · uses yesterday's rice", green "4 of 5 at home" right.
- Secondary "I'm eating leftovers".

### 10 Leftovers night
- Top bar title "Tonight"; fox eating with a spoon.
- "Leftovers count!"; "Yesterday's Butter Chicken keeps your 4-day streak alive. Honestly, it's better the next day."
- Primary "Log leftovers"; secondary "❄ Night out? Use a freeze (1 left)" (sky snowflake); text "Actually, let's cook".

### 11 Plan
- Title "This week" + pills.
- Week strip: mono day labels, big dates; past days dim; today = pink filled circle, pink label; dots under days: green = cooked, white = planned.
- Divider; legend "● Cooked ● Planned" left, "6 of 7 planned" right.
- Day sections: pink dot "TONIGHT · FRI 27", grey dot "SAT 28", "SUN 29"; rows: square photo, title, "50 min · 4 servings", chevron.
- Primary "Shop the week" with mono "7 TO BUY".
- Fox peeking out of a fridge above a bubble (tail up): "I peeked in your fridge: 2 of 5 for tonight's pizza are here. (That old sauce in the back looks suspicious.)"

### 12 Groceries
- Title "Groceries" + pills; green progress bar + mono green "1 OF 8 · 7 LEFT".
- Bubble (tail right) "Are we feeding a village or just making pizza?" + fox with grocery bags.
- "+ Add an item" input (dark fill).
- Aisles: colored dot + mono name + mono "2 LEFT": PRODUCE (green), MEAT (pink), DAIRY & EGGS (sky), BAKERY…
- Rows: check circle, name, recipe name (or "3 recipes"), mono amount right. Checked rows dim and stay in place.

### 13 Groceries all done
- Bar full, "8 OF 8 · DONE".
- Sleepy fox with a bag, sitting on the card's top edge.
- Card: "We survived the store." / "Don't forget the bags in the car." / chips "8 items", "3 dinners covered", "+20 XP".
- Primary "Start tonight's pizza"; text "Show 8 bought items".

### 14 Import (in progress)
- X; mono center "IMPORTING FROM TIKTOK".
- Photo (left) + mono pink "@SPICECRAFT · CREDITED & LINKED" + title "Hot Honey Chicken Burger".
- Steps: "01 Reading the caption ✓", "02 Finding the ingredients ✓", "03 Writing the steps" (current: pink number, bold white, pink dot), "04 Sizing it for 4 people" (pending, dim). Done numbers green.
- Fox studying (glasses, card) above a bubble (tail up): "Squinting at @spicecraft's chaotic captions... almost got it! Go browse, I'll come running the second it's in your Cookbook."
- Secondary "Keep browsing".

### 15 Import failed
- Same header; fox "oops" holding burnt toast.
- "Oops. I burnt that one."; "This video doesn't list its ingredients anywhere I can read. Paste the recipe text and I'll handle the rest."
- Primary "Paste recipe text"; secondary "Try another link".

### 16 Explore
- Title "Explore" + pills; search "Dishes, ingredients, creators".
- Filter chips (scroll, fade at edge): For you (pink filled), Quick, High protein, Comfort…
- "Trending this week" + mono "SEE ALL".
- Two-column masonry: photo, mono "@NADA_DL", title, "♡ 12.4K saves".

### 17 Search, no results
- Search field focused (pink-ish border) "dragonfruit lasagna".
- Thinking fox with "?".
- "Hmm, nobody's made that... yet."; "Try one of these, or import your own wild idea."
- Chips: Lasagna (saffron), Dragonfruit bowl (pink), Quick pasta (green), Under 20 min (sky).

### 18 Cookbook
- Title "Cookbook" + pills.
- Import card (dark pink tint, pink circle link icon): "Import a recipe" / "From TikTok, Instagram or YouTube" ›.
- Filter chips: All 32 (cream, selected), Imported 7, Favorites 9, Cooked…
- Two-column grid: photo, source badge ("TIKTOK", "INSTAGRAM") top left, title, "45 min · Cooked 3×".

### 19 Cookbook empty
- Sleeping fox with a pot.
- "Nothing here yet."; "I'll nap until you save something tasty. Any TikTok, Instagram or YouTube recipe works."
- Primary "Import a recipe"; text "Or browse Explore".

### 20 Profile
- Back; big lilac avatar "M"; "Moaiad"; mono lilac "LINE COOK · LV 4 · 460 XP"; fox chef flexing, top right.
- Lilac XP bar; mono "40 XP TO SOUS CHEF" / "NEXT: TALLER HAT".
- "🔥 3-day streak" + sky pill "❄ 1 freeze ready"; "Cook dinner today to make it 4. Leftovers count too."
- Month calendar: cooked days saffron, other days dark, today pink outline, future days dim.
- Legend "Cooked · 12 dinners", "Today".
- Badges: First dish (sky), On a roll (saffron), Explorer (green), 50 meals (locked, "23 / 50").
- Rows: Pantry Pop Pro "Try free ›", Dinner reminder "5 pm ›", Diet & allergies "None ›".

### 21 Reminder tone
- Back; "How pushy should I be?"; shy giggling fox, top right.
- Options: Gentle "polite", Cheeky "recommended" (selected), Dramatic "you asked".
- Mono "WHAT CHEEKY SOUNDS LIKE"; 3 notification previews (pink "pp" icon, "Pantry Pop", time):
  - 5:00 pm "The pizza dough has been staring at me for an hour. Your move."
  - 7:30 pm "You have 2 of 5 things for pizza. That's basically 40% of a pizza."
  - 9:45 pm "Your 3-day streak called. It says it misses you."
- "Remind me at" … mono "5:00 PM". Primary "Save".

### 22 Weekly recap
- X; mono "YOUR WEEK · 23–29 NOV"; heart-eyes fox with pasta and pizza.
- "You cooked 5 dinners. I'm emotional."
- 2×2 cards: "5" (saffron) dinners cooked; "3" (sky) new recipes tried; "5 days" (green) current streak; "+260" (lilac) XP this week.
- Pink tint card: "Top dish: Margherita Pizza. You said "Loved it". So did everyone at the table."
- Primary "Plan next week".

## Numbers that must agree (one source)

- Streak 3 before tonight's dinner → 4 after (Home, Plan, Profile, Streak screen, reminder copy).
- XP 460 (pills, Profile), +50 per dinner.
- Challenge 3/5 → 4/5 after cooking.
- "2 of 5 at home" (Home, Recipe, Plan fox, reminder copy).
- Groceries "7 left" = Plan "7 TO BUY"; "3 dinners covered" = planned dinners.
- Meals cooked 23 → "24 total"; Profile "23 / 50".
