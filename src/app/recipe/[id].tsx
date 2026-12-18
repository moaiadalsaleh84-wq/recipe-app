/**
 * The recipe page: the photo edge to edge (it stretches when you pull down and scrolls at half speed) with
 * back / share / heart on it, then the page sliding over it: the title, who made it, the facts, and three tabs
 * that stay under the top bar: Ingredients (tick what you have at home), Steps and Nutrition. At the bottom:
 * "Add 3 to list" (what's missing) and "Start cooking".
 */
import { BottomBar, useBottomBar } from '../../components/BottomBar';
import { IconButton } from '../../components/ui/IconButton';
import { router, useLocalSearchParams } from 'expo-router';
import { withProfiler } from '../../lib/devProfiler';
import { StatusBar } from 'expo-status-bar';
import { scheduleOnRN } from 'react-native-worklets';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Text';
import Animated, { Extrapolation, interpolate, interpolateColor, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Popover } from '../../components/Menu';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { PressableScale } from '../../components/ui/PressableScale';
import { RecipeCard } from '../../components/ui/RecipeCard';
import { mainIngredient } from '../../lib/bonus';
import { useToast } from '../../components/ui/Toast';
import { EmptyState, Segmented } from '../../components/ui';
import { ImportHint, ImportedPhotoOverlay, RecipeByRow, chooseOwnPhoto, isImported, useOpenLink } from '../../components/ImportCredit';
import { needsPhotoRetry, retryImportDetails } from '../../lib/importRetry';
import { HeartPop } from '../../components/Feel';
import { Bar, Divider, IngredientHeading, MonoLabel, SwapNumber } from '../../components/night';
import { goalsOn, type Recipe } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { playSound } from '../../lib/sounds';
import { pickPhoto } from '../../lib/photos';
import { pushOnce } from '../../lib/pushOnce';
import { shareText } from '../../lib/shareText';
import { useToggleFavorite } from '../../lib/useFavorite';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { rowsFor } from '../../lib/groceries';
import { ingredientSections } from '../../lib/ingredientSections';
import { isStaple, pantryHas } from '../../lib/pantry';
import { useStore } from '../../state/store';
import { macroPercents } from '../../lib/percent';
import { FoodIcon } from '../../components/FoodIcon';
import { StepText } from '../../components/StepText';
import { alpha, box, fonts, layout, radii, roles, typography, useTheme } from '../../theme';
import { duration, keepTogether, nb } from '../../lib/text';
import { PhotoFrame } from '../../components/PhotoFrame';
import { useAdminMode } from '../../lib/discoverApi';
import { useDiscoverSave, useDiscoverSaved } from '../../components/DiscoverCard';
import { HorizontalList } from '../../components/HorizontalList';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';

type Tab = 'ingredients' | 'steps' | 'nutrition';
const TABS: { label: string; value: Tab; testID: string }[] = [
  { label: 'Ingredients', value: 'ingredients', testID: 'tab-ingredients-button' },
  { label: 'Steps', value: 'steps', testID: 'tab-steps-button' },
  { label: 'Nutrition', value: 'nutrition', testID: 'tab-nutrition-button' },
];
/** How far the page's round top reaches over the photo. */
const OVERLAP = 24;

// The top bar's see-through starting colors, made here once: the bar's animation runs on the UI
// thread on iPhone, where calling alpha() (a plain JS function) crashes the app the moment the
// page opens.
const BAR_CLEAR = alpha(roles.bg, 0);
const LINE_CLEAR = alpha(roles.hairline, 0);

function RecipeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();
  const toggleFavorite = useToggleFavorite();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe, isFavorite, units, notes, cookbooks, favorites, setRecipeImage, setCover, cooked, goals, profile, isPro, allRecipes, fun, markImportHintSeen, updateRecipe, pantry, addPantry, removePantry, findBySource } = useStore();
  // A Discover recipe you've saved: your own copy, on this same page (nothing reloads when you tap the heart).
  const opened = getRecipe(id);
  const recipe = (opened?.discover && findBySource(opened.sourceUrl)) || opened;
  const openLink = useOpenLink();
  const { toggle: toggleDiscover } = useDiscoverSave();
  const discoverId = recipe?.discover?.id ?? recipe?.discoverId;
  const inMine = useDiscoverSaved(discoverId, recipe?.sourceUrl);
  // Recipes this user imported from a link carry their creator's credit, always shown.
  const imported = !!recipe && isImported(recipe);
  // The first time an imported recipe opens: a hint at the "Recipe by" row, once, ever.
  const [showHint, setShowHint] = useState(() => imported && !fun.seenImportHint && !!recipe?.sourceUrl);
  useEffect(() => {
    if (showHint) markImportHintSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opens sized for your household (from onboarding), or the recipe's own servings.
  const [servings, setServings] = useState(profile.household ?? recipe?.servings ?? 2);
  const [tab, setTab] = useState<Tab>('ingredients');
  const [menuOpen, setMenuOpen] = useState(false);
  const admin = useAdminMode();

  const [estOpen, setEstOpen] = useState(false);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // A basil block: the whole photo (4:3, rounded corners) under the buttons. The page starts OVERLAP higher, over the block's bottom.
  const photoTop = insets.top + 8 + layout.tap + 8;
  const photoHeight = Math.round(Math.min((width - layout.screen * 2) * 0.75, height * 0.4));
  const heroHeight = photoTop + photoHeight + 16 + OVERLAP;
  // Pulled down: the photo stretches to fill the gap. Scrolled up: it moves at half the speed of the page.
  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return { transform: [{ translateY: y / 2 }, { scale: y < 0 ? 1 - y / heroHeight : 1 }] };
  });
  // Once the photo has scrolled up under the buttons, a solid bar fades in behind them.
  const barHeight = insets.top + 8 + layout.tap + 8;
  const barThreshold = Math.max(80, heroHeight - OVERLAP - barHeight);
  const barStyle = useAnimatedStyle(() => {
    const p = interpolate(scrollY.get(), [barThreshold - 40, barThreshold], [0, 1], Extrapolation.CLAMP);
    return { backgroundColor: interpolateColor(p, [0, 1], [BAR_CLEAR, roles.bg]), borderBottomColor: interpolateColor(p, [0, 1], [LINE_CLEAR, roles.hairline]) };
  });
  // The tabs scroll with the page until they reach the top bar, then stay right under it.
  const tabsTop = useSharedValue(Number.MAX_SAFE_INTEGER);
  const stickyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scrollY.get() - (tabsTop.get() - barHeight)) }] }));
  const bar = useBottomBar();
  const [barSolid, setBarSolid] = useState(false);
  useAnimatedReaction(
    () => scrollY.get() > barThreshold - 20,
    (solid, was) => {
      if (solid !== was) scheduleOnRN(setBarSolid, solid);
    },
    [barThreshold],
  );

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!recipe) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.c.bg }}>
        <EmptyState icon="fork" title="This recipe is gone" message="It may have been removed." action={{ label: 'Back to recipes', onPress: goBack }} />
      </View>
    );
  }

  // A Discover recipe you haven't saved.
  const fromDiscover = !!recipe.discover;
  // From Discover: the heart is "in your recipes". Every other recipe: in your favorites.
  const fav = discoverId ? inMine : isFavorite(recipe.id);
  const inCookbooks = cookbooks.filter((c) => c.recipeIds.includes(recipe.id)).length + (favorites.includes(recipe.id) ? 1 : 0);
  // Checked recipe text already gives °C and °F ("200°C (400°F)"): shown exactly as written.
  const stepFor = (step: string) => (recipe.source === 'pantry-pop' ? step : convertStepText(step, units));
  const main = mainIngredient(recipe);
  const alsoLike = allRecipes
    .filter((r) => r.id !== recipe.id)
    .map((r) => ({ r, score: (main !== 'any' && mainIngredient(r) === main ? 2 : 0) + (r.category === recipe.category ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.r.title.localeCompare(b.r.title))
    .slice(0, 3)
    .map((x) => x.r);

  const sections = ingredientSections(recipe.ingredients, recipe.stepMeta);

  // At home: ticking an ingredient puts it in your pantry (so every screen agrees); unticking
  // takes out whatever covered it.
  const listed = recipe.ingredients.filter((i) => !isStaple(i.name));
  const atHome = (name: string) => pantryHas(pantry, name);
  const have = listed.filter((i) => atHome(i.name)).length;
  // Counted like the sheet it opens: the same ingredient twice is one thing to buy.
  const missing = rowsFor([{ recipeId: recipe.id, ingredients: listed.filter((i) => !atHome(i.name)) }]);
  const toggleHome = (name: string) => {
    haptics.tap();
    if (!atHome(name)) playSound('tick');
    if (atHome(name)) pantry.filter((p) => pantryHas([p], name)).forEach(removePantry);
    else addPantry(name);
  };

  const onFavorite = () => (discoverId ? toggleDiscover(discoverId, recipe.sourceUrl) : toggleFavorite(recipe.id));
  const onShare = async () => {
    try {
      await Share.share({ title: recipe.title, message: shareText(recipe, servings, units) });
    } catch {
      toast({ message: 'Sharing isn’t available here', tone: 'warning' });
    }
  };
  // Your own (written) recipe: add or change its photo.
  const pickOwnPhoto = async () => {
    try {
      const uri = await pickPhoto();
      if (uri) {
        setRecipeImage(recipe.id, { uri });
        haptics.success();
        toast({ message: 'Photo saved', icon: 'camera' });
      }
    } catch {
      toast({ message: 'Couldn’t open your photos', tone: 'warning' });
    }
  };
  // Imported recipes: your own photo replaces the imported one; the original is kept (⋯ menu).
  const onOwnPhoto = async () => {
    try {
      const uri = await chooseOwnPhoto();
      if (uri) {
        setRecipeImage(recipe.id, { uri });
        haptics.success();
        toast({ message: 'Your photo is on this recipe', icon: 'camera' });
      }
    } catch {
      toast({ message: 'Couldn’t open your photos', tone: 'warning' });
    }
  };
  const retryPhoto = async () => {
    const patch = await retryImportDetails(recipe);
    if (patch) {
      updateRecipe(recipe.id, patch);
      toast({ message: patch.importedImage ? 'Got the photo.' : 'Got the creator, but no photo', icon: 'check' });
    } else toast({ message: 'Still no photo. Try again later.', tone: 'warning' });
  };
  // Your photo of the dish, taken after cooking: the cover until you switch back here.
  const dishPhoto = cooked.find((c) => c.recipeId === recipe.id && c.photo)?.photo;
  const usingOwnPhoto = !!recipe.image && !(recipe.importedImage && typeof recipe.image === 'object' && recipe.image.uri === recipe.importedImage.card);

  // Imported recipes: what the AI had to suggest. Only shown when something was.
  const estAmounts = recipe.ingredients.some((i) => i.estimated);
  const estSteps = !!recipe.stepMeta?.some((m) => m.estimated);
  const estOther = !!recipe.estimated?.servings || !!recipe.estimated?.time;
  const estParts = [estAmounts && 'amounts', estSteps && 'steps', estOther && !estAmounts && !estSteps && 'details'].filter(Boolean) as string[];
  // One small line at the end of the list it's about; tapping it explains.
  const estimatedLine = estParts.length ? (
    <PressableScale onPress={() => setEstOpen((o) => !o)} haptic="select" accessibilityRole="button" accessibilityLabel={`Some ${estParts[0]} are estimates. ${estOpen ? 'Hide' : 'Show'} why`} aria-expanded={estOpen} hitSlop={8} style={styles.estLine} testID="estimated-line">
      <View style={styles.estRow}>
        <Icon name="info" size={14} color={t.c.ink2} />
        <Text style={[t.type.footnote, { color: t.c.ink2 }]}>{`Some ${estParts[0]} are estimates`}</Text>
      </View>
      {estOpen && (
        <Text style={[t.type.footnote, { color: t.c.ink2, marginTop: 4 }]} testID="estimated-more">
          {`The original didn’t say exactly, so the app suggested ${estParts.join(' and ')}${estAmounts ? ' (the amounts in grey)' : ''}. Check them before cooking.`}
        </Text>
      )}
    </PressableScale>
  ) : null;

  // The one row of facts. (No calories known: left out, never "0 kcal".)
  const facts = [
    { label: 'Time', value: duration(recipe.minutes) },
    ...(recipe.calories > 0 ? [{ label: 'Calories', value: nb(recipe.calories, 'kcal') }] : []),
    ...(recipe.difficulty ? [{ label: 'Level', value: recipe.difficulty as string }] : []),
  ];

  // Everything else lives in the ⋯ menu, which only shows when there's something in it.
  const menuRows = [
    ...(admin && imported && recipe.custom && recipe.sourceUrl ? [{ label: 'Publish to Discover (admin)', icon: 'crown' as const, onPress: () => router.push({ pathname: '/publish/[id]', params: { id: recipe.id } }) }] : []),
    ...(!fromDiscover ? [{ label: inCookbooks > 0 ? 'Saved to a cookbook' : 'Save to a cookbook', icon: inCookbooks > 0 ? ('bookmarkFill' as const) : ('bookmark' as const), onPress: () => router.push({ pathname: '/save-to-cookbook', params: { id: recipe.id } }) }] : []),
    ...(recipe.custom ? [{ label: 'Edit recipe', icon: 'edit' as const, onPress: () => router.push({ pathname: '/recipe/new', params: { edit: recipe.id } }) }] : []),
    ...(imported && recipe.creatorUrl ? [{ label: 'Open creator’s profile', icon: 'people' as const, onPress: () => openLink(recipe.creatorUrl) }] : []),
    ...(needsPhotoRetry(recipe) ? [{ label: 'Retry photo', icon: 'camera' as const, onPress: () => void retryPhoto() }] : []),
    ...(recipe.coverReplaced ? [{ label: 'Use the original photo', icon: 'undo' as const, onPress: () => setCover(recipe.id, null) }] : []),
    ...(!recipe.coverReplaced && dishPhoto && !fromDiscover ? [{ label: 'Use my photo of the dish', icon: 'camera' as const, onPress: () => setCover(recipe.id, dishPhoto) }] : []),
    ...(usingOwnPhoto && !recipe.coverReplaced && recipe.importedImage ? [{ label: 'Use imported photo', icon: 'undo' as const, onPress: () => setRecipeImage(recipe.id, { uri: recipe.importedImage!.card }) }] : []),
    ...(recipe.custom && !imported && recipe.image ? [{ label: 'Change photo', icon: 'camera' as const, onPress: () => void pickOwnPhoto() }] : []),
    ...(imported && !recipe.discover ? [{ label: 'Use my own photo', icon: 'camera' as const, onPress: () => void onOwnPhoto() }] : []),
    ...(discoverId ? [{ label: 'Report', icon: 'flag' as const, onPress: () => router.push({ pathname: '/report/[id]', params: { id: discoverId } }) }] : []),
    ...(recipe.custom ? [{ label: 'Delete recipe', icon: 'trash' as const, destructive: true, onPress: () => router.push({ pathname: '/delete-recipe', params: { id: recipe.id } }) }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      {/* Light only while the photo is behind the clock; dark once the cream bar fills in (or with no photo). */}
      <StatusBar style={barSolid || !recipe.image ? 'dark' : 'light'} animated />
      {/* Back, share and heart float over the photo on see-through dark circles. */}
      <Animated.View style={[styles.controls, { paddingTop: insets.top + 8 }, barStyle]} testID="detail-controls">
        <IconButton icon="back" label="Back" onPress={goBack} />
        <View style={styles.controlsRight}>
          <IconButton icon="share" label="Share recipe" onPress={() => void onShare()} />
          <HeartPop on={fav} reach={30}>
            <IconButton
              icon={fav ? 'heartFill' : 'heart'}
              color={fav ? roles.brand : undefined}
              label={fav ? 'Remove from your recipes' : 'Save to your recipes'}
              onPress={onFavorite}
            />
          </HeartPop>
          {recipe.custom || discoverId || admin || recipe.coverReplaced || dishPhoto ? <IconButton icon="more" label="More" onPress={() => setMenuOpen(true)} /> : null}
        </View>
      </Animated.View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} overScrollMode="never" contentInsetAdjustmentBehavior="never" keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: bar.space }}>
        <View style={{ width, height: heroHeight, backgroundColor: roles.success }} testID="hero">
          <Animated.View style={[{ width, height: heroHeight, paddingTop: photoTop, paddingHorizontal: layout.screen }, heroStyle]}>
            <PhotoFrame recipe={recipe} hero iconSize={64} radius={radii.card} style={{ width: width - layout.screen * 2, height: photoHeight }} />
          </Animated.View>
          {/* What sits on the photo stays above the page's edge. */}
          <View pointerEvents="box-none" style={[styles.onHero, { top: photoTop, height: photoHeight }]}>
            {imported && !recipe.discover && <ImportedPhotoOverlay recipe={recipe} ownPhoto={usingOwnPhoto} />}
            {recipe.custom && !imported && !recipe.image && <Button label="Add a photo" icon="camera" size="small" kind="secondary" onPress={() => void pickOwnPhoto()} style={styles.heroButton} testID="add-photo" />}
          </View>
        </View>

        {/* Everything is here from the first frame: the page never slides in empty. */}
        <View style={styles.body}>
          {/* Title → who made it → time, calories, level → tabs. The facts are in view without scrolling. */}
          {/* At most 2 lines at 28pt: a longer title shrinks to fit rather than wrapping to a 3rd line. */}
          <Text style={[t.type.title1, t.noWidows.style, { color: t.c.ink }]} {...t.noWidows.props} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
            {recipe.title}
          </Text>
          {imported && (
            <>
              {showHint && <ImportHint video={recipe.source !== 'web'} onClose={() => setShowHint(false)} />}
              <RecipeByRow
                recipe={recipe}
                onPress={() => {
                  setShowHint(false);
                  openLink(recipe.sourceUrl);
                }}
              />
            </>
          )}
          {!imported && !!recipe.sourceUrl && <SourceLink url={recipe.sourceUrl} onOpen={() => openLink(recipe.sourceUrl)} />}
          <View style={styles.facts} accessible accessibilityLabel={facts.map((f) => `${f.label}: ${f.value}`).join(', ')} testID="recipe-facts">
            {facts.map((f, i) => (
              <View key={f.label} style={[styles.fact, i > 0 && styles.factLine]}>
                <Text style={[t.type.headline, { color: t.c.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {f.value}
                </Text>
                <Text style={[t.type.caption, { color: t.c.ink2 }]} numberOfLines={1}>
                  {f.label}
                </Text>
              </View>
            ))}
          </View>

          <Animated.View onLayout={(e) => tabsTop.set(heroHeight - OVERLAP + e.nativeEvent.layout.y)} style={[styles.tabs, stickyStyle]} testID="recipe-tabs">
            <Segmented wide label="Recipe" value={tab} onChange={setTab} options={TABS} />
          </Animated.View>

          {tab === 'ingredients' && (
            <View testID="tab-ingredients">
              {/* The servings on their own row; the at-home hint on its own line under it (it never wraps beside the stepper). */}
              <View style={styles.servingsRow}>
                <Text style={[t.type.body, { color: t.c.ink, flex: 1 }]}>Servings</Text>
                <Stepper value={servings} onChange={setServings} />
              </View>
              {listed.length > 0 && (
                <View style={{ marginBottom: 8 }} testID="at-home-count">
                  {/* Nothing ticked yet: say what the circles are for, instead of a bare "0 of 6". */}
                  {have > 0 ? (
                    <SwapNumber style={[t.type.callout, { color: have >= listed.length ? roles.success : t.c.ink2 }]}>{`${have} of ${listed.length} at home`}</SwapNumber>
                  ) : (
                    <Text style={[t.type.callout, { color: t.c.ink2 }]}>Tap the circles for what you have at home</Text>
                  )}
                </View>
              )}
              {/* Under headings ("Marinade", "Glaze") when the recipe has parts. */}
              {sections.map((part) => (
              <View key={part.title ?? ''}>
              {part.title && <IngredientHeading>{part.title}</IngredientHeading>}
              {part.rows.map(({ item, source: ing, index: i }, n) => {
                const shown = amountFor(ing, servings, recipe.servings, units);
                const label = ingredientLabel(item.name, shown);
                const staple = isStaple(ing.name);
                // Salt, pepper and water are always at home: ticked, with the same circle as every row.
                const home = staple || atHome(ing.name);
                return (
                  <View key={`${ing.id}-${i}`}>
                    {n > 0 && <Divider />}
                    <PressableScale
                      onPress={staple ? undefined : () => toggleHome(ing.name)}
                      haptic={null}
                      disabled={staple}
                      dimWhenDisabled={false}
                      accessibilityRole="checkbox"
                      aria-checked={home}
                      accessibilityLabel={`${shown.text} ${label}${ing.estimated ? ', estimated amount' : ''}${home ? ', at home' : ''}`.trim()}
                      style={styles.ingredient}
                      testID={`ing-row-${ing.id}`}
                    >
                      <Checkbox checked={home} />
                      <FoodIcon name={ing.name} aisle={ing.aisle} />
                      {/* Line 1: the name (full width, wraps between words) and the amount on the right.
                          Line 2: the note in grey. The green check already says "at home". */}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.ingLine}>
                          <Text style={[t.type.body, { color: t.c.ink, flex: 1 }]}>{label}</Text>
                          {/* An estimated amount is grey (the line at the end of the list explains), not black. */}
                          <Text style={[t.type.amount, styles.amount, { color: ing.estimated ? t.c.ink2 : t.c.ink }]} numberOfLines={1} testID={`qty-${ing.id}`}>
                            {shown.text}
                          </Text>
                        </View>
                        {item.note ? <Text style={[t.type.footnote, { color: t.c.ink2 }]}>{item.note}</Text> : null}
                      </View>
                    </PressableScale>
                  </View>
                );
              })}
              </View>
              ))}
              {(estAmounts || !estSteps) && estimatedLine}
            </View>
          )}

          {tab === 'steps' && (
            <View testID="tab-steps">
              {recipe.steps.map((step, i) => (
                <View key={i}>
                  <View style={styles.step} accessible accessibilityLabel={`Step ${i + 1}. ${stepFor(step)}`}>
                    <Text style={[t.type.amount, { color: roles.ink, width: 30 }]}>{String(i + 1).padStart(2, '0')}</Text>
                    <View style={{ flex: 1, gap: 4 }}>
                      <StepText text={keepTogether(stepFor(step))} ingredients={recipe.ingredients} amountOf={(ing) => `${amountFor(ing, servings, recipe.servings, units).text} ${ing.name}`.trim()} style={[t.type.body, { color: t.c.ink }]} />
                      {recipe.stepMeta?.[i]?.estimated && <MonoLabel color={roles.streak}>est.</MonoLabel>}
                    </View>
                  </View>
                </View>
              ))}
              {estSteps && estimatedLine}
            </View>
          )}

          {tab === 'nutrition' && <Nutrition recipe={recipe} proteinGoal={isPro && goalsOn(goals) ? goals.protein : undefined} />}

            <>
              <Text style={[t.type.title2, styles.h2, { color: t.c.ink }]} accessibilityRole="header">
                My notes
              </Text>
              {/* A row that opens a small sheet to write in (a field here opened the keyboard by accident). */}
              <PressableScale
                onPress={() => router.push({ pathname: '/recipe-notes', params: { id: recipe.id } })}
                accessibilityRole="button"
                accessibilityLabel={notes[recipe.id] ? `My notes: ${notes[recipe.id]}. Edit` : 'Add a note'}
                style={styles.notesRow}
                testID="notes-row"
              >
                <Icon name="notes" size={20} color={t.c.ink2} />
                <Text style={[t.type.body, { flex: 1, color: notes[recipe.id] ? t.c.ink : t.c.ink3 }]} numberOfLines={2}>
                  {notes[recipe.id] || 'Swaps, tweaks, who loved it…'}
                </Text>
                <Icon name="chevronRight" size={13} color={t.c.ink2} />
              </PressableScale>
              {/* Never a dead end: three more to try. */}
              {alsoLike.length > 0 && (
                <>
                  <Text style={[t.type.title2, styles.h2, { color: t.c.ink }]} accessibilityRole="header">
                    You might also like
                  </Text>
                  <HorizontalList gap={12} contentStyle={{ paddingBottom: 8 }} testID="also-like">
                    {alsoLike.map((r) => (
                      <RecipeCard key={r.id} recipe={r} width={160} />
                    ))}
                  </HorizontalList>
                </>
              )}
            </>
        </View>
      </Animated.ScrollView>

      <MoreMenu visible={menuOpen} onClose={() => setMenuOpen(false)} top={insets.top + 60} rows={menuRows} />

      {/* The two actions, floating over a blur; the page ends above them. */}
      <BottomBar bar={bar} testID="recipe-actions">
        {/* Both labels at the full 17pt, never cut: "Add 19", or a short "List" when nothing is missing, is
            as wide as its text needs; Start cooking takes the rest. */}
        <Button
          kind="dark"
          label={missing > 0 ? <SwapNumber style={[t.type.headline, { color: t.c.onBrand }]}>{`Add ${missing} to list`}</SwapNumber> : 'Add to list'}
          fit={false}
          accessibilityLabel={missing > 0 ? `Add the ${missing} missing ingredients to your list` : 'Add ingredients to your list'}
          onPress={() => pushOnce({ pathname: '/add-to-list', params: { recipe: recipe.id, servings: String(servings) } })}
          style={{ flexShrink: 0 }}
          faceStyle={{ paddingHorizontal: 20 }}
          testID="add-missing"
        />
        <Button label="Start cooking" haptic="medium" onPress={() => pushOnce({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })} style={{ flex: 1 }} faceStyle={{ paddingHorizontal: 12 }} testID="cook-now" />
      </BottomBar>
    </View>
  );
}

const servingsLabel = (n: number) => `${n} ${n === 1 ? 'serving' : 'servings'}`;

/** "−  4 servings  +" with round dark buttons. */
function Stepper({ value, onChange, min = 1, max = 24 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const t = useTheme();
  const step = (d: number) => {
    const n = Math.min(max, Math.max(min, value + d));
    if (n !== value) {
      haptics.select();
      onChange(n);
    }
  };
  return (
    <View
      style={styles.stepper}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Servings"
      accessibilityValue={{ min, max, now: value, text: `${value} servings` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      testID="servings-stepper"
    >
      <IconButton icon="minus" label="Fewer servings" onPress={() => step(-1)} color={value <= min ? t.c.ink3 : t.c.ink} />
      <View style={styles.stepperText} testID="servings-label">
        <SwapNumber style={[t.type.amount, typography.body, { color: t.c.ink }]}>{servingsLabel(value)}</SwapNumber>
      </View>
      <IconButton icon="plus" label="More servings" onPress={() => step(1)} color={value >= max ? t.c.ink3 : t.c.ink} />
    </View>
  );
}

/** A link to where a non-imported recipe came from. */
function SourceLink({ url, onOpen }: { url: string; onOpen: () => void }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onOpen} accessibilityRole="link" accessibilityLabel={`Open original recipe at ${hostOf(url)}`} style={styles.source}>
      <Text style={[t.type.body, { color: t.c.ink2 }]}>
        Original at <Text style={{ color: t.c.ink, ...fonts.semibold }}>{hostOf(url)}</Text>
      </Text>
      <Icon name="chevronRight" size={13} color={t.c.ink2} />
    </PressableScale>
  );
}

/** Per-serving nutrition: calories, then each macro with grams, its share and a bar. */
function Nutrition({ recipe, proteinGoal }: { recipe: Recipe; proteinGoal?: number }) {
  const t = useTheme();
  const { protein, carbs, fat } = recipe.nutrition;
  const [pP, pC, pF] = macroPercents(protein, carbs, fat);
  const rows = [
    { label: 'Protein', grams: protein, pct: pP, color: roles.ink },
    { label: 'Carbs', grams: carbs, pct: pC, color: roles.streak },
    { label: 'Fat', grams: fat, pct: pF, color: roles.success },
  ];
  return (
    <View style={{ paddingTop: 16, gap: 20 }} testID="tab-nutrition" accessible accessibilityLabel={`${recipe.calories} calories, ${protein} grams protein, ${carbs} grams carbs, ${fat} grams fat per serving`}>
      <Text style={[t.type.display, { color: t.c.ink }]}>
        {nb(recipe.calories, 'kcal')}
        <Text style={[t.type.body, { color: t.c.ink2 }]}> per serving</Text>
      </Text>
      {!!recipe.servingSize && (
        <Text style={[t.type.callout, { color: t.c.ink2, marginTop: -12 }]} testID="serving-size">
          {`1 serving ≈ ${keepTogether(recipe.servingSize)}`}
        </Text>
      )}
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <MonoLabel color={r.color}>{r.label}</MonoLabel>
            <Text style={[t.type.amount, { color: t.c.ink }]}>
              {nb(r.grams, 'g')} · {r.pct}%
            </Text>
          </View>
          <Bar value={r.pct / 100} color={r.color} height={8} />
        </View>
      ))}
      {proteinGoal ? (
        <Text style={[t.type.footnote, { color: t.c.ink2 }]}>
          {Math.round((protein / proteinGoal) * 100)}% of your {nb(proteinGoal, 'g')} daily protein goal
        </Text>
      ) : null}
      {!!recipe.nutritionBreakdown?.length && (
        <View style={{ gap: 4 }} testID="nutrition-breakdown">
          <MonoLabel>Included in the kcal</MonoLabel>
          {recipe.nutritionBreakdown.map((b) => (
            <View key={b.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[t.type.footnote, { color: t.c.ink, flex: 1 }]}>{b.name}</Text>
              <Text style={[t.type.amount, { color: t.c.ink }]}>{nb(b.calories, 'kcal')}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={[t.type.footnote, { color: t.c.ink3 }]}>{'Per serving, estimated from the ingredients. Not medical advice.'}</Text>
    </View>
  );
}

/** The ⋯ menu: save to a cookbook, edit, report and the like. */
function MoreMenu({ visible, onClose, top, rows }: { visible: boolean; onClose: () => void; top: number; rows: { label: string; icon: IconName; onPress: () => void; destructive?: boolean }[] }) {
  const t = useTheme();
  return (
    // Springs out of the ⋯ button's corner (top right) and back.
    <Popover visible={visible} onClose={onClose} style={[styles.menu, { top }]}>
        <View style={styles.menuFace} accessibilityRole="menu">
          {rows.map((r) => (
            <PressableScale
              key={r.label}
              onPress={() => {
                onClose();
                r.onPress();
              }}
              accessibilityLabel={r.label}
              accessibilityRole="menuitem"
              style={styles.menuRow}
            >
              <Icon name={r.icon} size={18} color={r.destructive ? t.c.danger : roles.ink} />
              <Text style={[t.type.body, { color: r.destructive ? t.c.danger : t.c.ink, flex: 1 }]}>{r.label}</Text>
            </PressableScale>
          ))}
        </View>
    </Popover>
  );
}

const hostOf = (url: string) => {
  const m = url.match(/^https?:\/\/(?:www\.)?([^/]+)/i);
  return m ? m[1] : url;
};

const styles = StyleSheet.create({
  heroButton: { position: 'absolute', right: 20, bottom: 16 },
  onHero: { position: 'absolute', left: layout.screen, right: layout.screen },
  body: { marginTop: -OVERLAP, paddingHorizontal: layout.screen, paddingTop: 24, backgroundColor: roles.bg, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, borderCurve: 'continuous' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32, alignSelf: 'flex-start' },
  facts: { flexDirection: 'row', marginTop: 16 },
  fact: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  factLine: { borderLeftWidth: 1, borderLeftColor: roles.hairline },
  estLine: { marginTop: 16, alignSelf: 'flex-start' },
  estRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Full width, so nothing shows beside it while it's stuck under the top bar.
  tabs: { zIndex: 2, marginTop: 16, marginHorizontal: -layout.screen, paddingHorizontal: layout.screen, paddingVertical: 8, backgroundColor: roles.bg },
  servingsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperText: { minWidth: 92, alignItems: 'center' },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingVertical: 8 },
  ingLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  amount: { minWidth: 48, maxWidth: 110, ...typography.body, fontVariant: ['tabular-nums'], textAlign: 'right' },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 16 },
  h2: { marginTop: 40, marginBottom: 12 },
  notesRow: { ...box, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderRadius: radii.input, paddingHorizontal: 16, paddingVertical: 16, borderCurve: 'continuous' },
  controls: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: layout.screen, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1 },
  controlsRight: { flexDirection: 'row', gap: 12 },
  menu: { position: 'absolute', right: 16, width: 260, maxWidth: '90%' },
  menuFace: { ...box, borderRadius: radii.card, borderCurve: 'continuous', paddingVertical: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 48 },
});

export default withProfiler('Recipe', RecipeScreen);
