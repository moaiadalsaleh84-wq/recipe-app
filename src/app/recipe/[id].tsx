/**
 * The recipe page (design 14): the photo edge to edge with back / heart / share on it, then a white sheet over it:
 * where it's from, the title, the facts with the servings stepper, your history with stamps and your note, and
 * three tabs that stay under the top bar: Ingredients (tick what you have at home), Steps and Nutrition.
 * At the bottom: "Add 3 to list" (what's missing) and "Start cooking".
 */
import { router, useLocalSearchParams } from 'expo-router';
import { withProfiler } from '../../lib/devProfiler';
import { StatusBar } from 'expo-status-bar';
import { scheduleOnRN } from 'react-native-worklets';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Stamp, Tick } from '../../components/brio';
import { useCompact } from '../../components/brio/compact';
import { RecipeTile } from '../../components/brio/RecipeTile';
import { dinnerStamp } from '../../lib/stampSeed';
import { color, type } from '../../theme/brio';
import { roles } from '../../theme';
import { Text } from '../../components/Text';
import Animated, { Extrapolation, interpolate, interpolateColor, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Popover } from '../../components/Menu';
import { useRemoveRecipe } from '../../lib/useRemoveRecipe';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { PressableScale } from '../../components/ui/PressableScale';
import { mainIngredient } from '../../lib/bonus';
import { useToast } from '../../components/ui/Toast';
import { ImportHint, ImportedPhotoOverlay, RecipeByRow, chooseOwnPhoto, isImported, useOpenLink } from '../../components/ImportCredit';
import { needsPhotoRetry, retryImportDetails } from '../../lib/importRetry';
import { HeartPop } from '../../components/Feel';
import { goalsOn, type Recipe } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { playSound, preloadSounds } from '../../lib/sounds';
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
import { StepText } from '../../components/StepText';
import { duration, keepTogether, nb, shortName } from '../../lib/text';
import { PhotoFrame } from '../../components/PhotoFrame';
import { HorizontalList } from '../../components/HorizontalList';
import { useDust } from '../../lib/useDust';

type Tab = 'ingredients' | 'steps' | 'nutrition';
const TABS: { label: string; value: Tab; testID: string }[] = [
  { label: 'Ingredients', value: 'ingredients', testID: 'tab-ingredients-button' },
  { label: 'Steps', value: 'steps', testID: 'tab-steps-button' },
  { label: 'Nutrition', value: 'nutrition', testID: 'tab-nutrition-button' },
];
/** How far the page's round top reaches over the photo. */
const OVERLAP = 32;

// The top bar's colors as plain strings: its animation runs on the UI thread on iPhone.
const BAR_CLEAR = 'rgba(255,255,255,0)';
const LINE_CLEAR = 'rgba(232,229,222,0)';

function RecipeScreen() {
  useEffect(() => preloadSounds(), []);
  const insets = useSafeAreaInsets();
  const compact = useCompact();
  const { width, height } = useWindowDimensions();
  const toast = useToast();
  const toggleFavorite = useToggleFavorite();
  // `cooked`: opened from a stamp on the Wall, on that dinner's date.
  const { id, cooked: stampDate, book: fromBook } = useLocalSearchParams<{ id: string; cooked?: string; book?: string }>();
  const { getRecipe, isFavorite, units, notes, cookbooks, favorites, setRecipeImage, setCover, cooked, goals, profile, isPro, allRecipes, fun, markImportHintSeen, updateRecipe, pantry, addPantry, removePantry, toggleInCookbook, hidden, showRecipe } = useStore();
  const remove = useRemoveRecipe();
  const recipe = getRecipe(id);
  const { info: dustOf } = useDust();
  const dust = recipe ? dustOf(recipe) : null;
  const openLink = useOpenLink();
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
  const [titleSmall, setTitleSmall] = useState(false);

  const [estOpen, setEstOpen] = useState(false);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // The photo runs edge to edge, up under the clock.
  // Without a photo the header is a low butter band (about half as tall), not a big empty block.
  const heroHeight = recipe?.image ? Math.round(Math.min(384, height * 0.45)) : insets.top + 8 + 44 + 8 + 92;
  // Pulled down: the photo stretches to fill the gap. Scrolled up: it moves at half the speed of the page.
  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return { transform: [{ translateY: y / 2 }, { scale: y < 0 ? 1 - y / heroHeight : 1 }] };
  });
  // Once the photo has scrolled up under the buttons, a solid bar fades in behind them.
  const barHeight = insets.top + 8 + 44 + 8;
  const barThreshold = Math.max(80, heroHeight - OVERLAP - barHeight);
  const barStyle = useAnimatedStyle(() => {
    const p = interpolate(scrollY.get(), [barThreshold - 40, barThreshold], [0, 1], Extrapolation.CLAMP);
    return { backgroundColor: interpolateColor(p, [0, 1], [BAR_CLEAR, color.paper]), borderBottomColor: interpolateColor(p, [0, 1], [LINE_CLEAR, color.line]) };
  });
  // The tabs scroll with the page until they reach the top bar, then stay right under it.
  const tabsTop = useSharedValue(Number.MAX_SAFE_INTEGER);
  const stickyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scrollY.get() - (tabsTop.get() - barHeight)) }] }));
  const [barSolid, setBarSolid] = useState(false);
  const [footer, setFooter] = useState(100);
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
      <View style={styles.gone}>
        <Text style={[type.l, { textAlign: 'center' }]}>This recipe is gone.</Text>
        <Text style={[type.callout, styles.mute, { textAlign: 'center' }]}>It may have been removed.</Text>
        <Button label="Back to recipes" onPress={goBack} style={{ marginTop: 8 }} />
      </View>
    );
  }

  const fav = isFavorite(recipe.id);
  // Every time you cooked it, oldest first.
  const history = cooked.filter((c) => c.recipeId === recipe.id).sort((a, b) => a.date.localeCompare(b.date));
  const note = notes[recipe.id];
  const editNote = () => router.push({ pathname: '/recipe-notes', params: { id: recipe.id } });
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

  const onFavorite = () => toggleFavorite(recipe.id);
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
        <Icon name="info" size={14} color={color.ink2} />
        <Text style={[type.footnote, styles.mute]}>{`Some ${estParts[0]} are estimates`}</Text>
      </View>
      {estOpen && (
        <Text style={[type.footnote, styles.mute, { marginTop: 4 }]} testID="estimated-more">
          {`The original didn’t say exactly, so the app suggested ${estParts.join(' and ')}${estAmounts ? ' (the amounts in grey)' : ''}. Check them before cooking.`}
        </Text>
      )}
    </PressableScale>
  ) : null;

  // Everything else lives in the ⋯ menu, which only shows when there's something in it.
  // Opened from inside a cookbook: taking it out of that cookbook comes first and is the safe choice.
  const fromCookbook = fromBook ? cookbooks.find((c) => c.id === fromBook && c.recipeIds.includes(recipe.id)) : undefined;
  const menuRows = [
    ...(fromCookbook ? [{ label: 'Remove from this cookbook', hint: `Stays in your recipes`, icon: 'close' as const, onPress: () => { toggleInCookbook(fromCookbook.id, recipe.id); toast({ message: `Removed from ${shortName(fromCookbook.name, 16)}`, icon: 'book', tone: 'info' }); goBack(); } }] : []),
    { label: 'Add to a cookbook', icon: inCookbooks > 0 ? ('bookmarkFill' as const) : ('bookmark' as const), onPress: () => router.push({ pathname: '/save-to-cookbook', params: { id: recipe.id } }) },
    ...(recipe.custom ? [{ label: 'Edit recipe', icon: 'edit' as const, onPress: () => router.push({ pathname: '/recipe/new', params: { edit: recipe.id } }) }] : []),
    ...(imported && recipe.creatorUrl ? [{ label: 'Open creator’s profile', icon: 'people' as const, onPress: () => openLink(recipe.creatorUrl) }] : []),
    ...(needsPhotoRetry(recipe) ? [{ label: 'Retry photo', icon: 'camera' as const, onPress: () => void retryPhoto() }] : []),
    ...(recipe.coverReplaced ? [{ label: 'Use the original photo', icon: 'undo' as const, onPress: () => setCover(recipe.id, null) }] : []),
    ...(!recipe.coverReplaced && dishPhoto ? [{ label: 'Use my photo of the dish', icon: 'camera' as const, onPress: () => setCover(recipe.id, dishPhoto) }] : []),
    ...(usingOwnPhoto && !recipe.coverReplaced && recipe.importedImage ? [{ label: 'Use imported photo', icon: 'undo' as const, onPress: () => setRecipeImage(recipe.id, { uri: recipe.importedImage!.card }) }] : []),
    ...(recipe.custom && !imported && recipe.image ? [{ label: 'Change photo', icon: 'camera' as const, onPress: () => void pickOwnPhoto() }] : []),
    ...(imported ? [{ label: 'Use my own photo', icon: 'camera' as const, onPress: () => void onOwnPhoto() }] : []),
    recipe.custom
      ? { label: 'Delete recipe', hint: 'Removes it from plans, List and cookbooks', icon: 'trash' as const, destructive: true, apart: true, onPress: () => router.push({ pathname: '/delete-recipe', params: { id: recipe.id, from: 'page' } }) }
      : hidden.includes(recipe.id)
        ? { label: 'Show in my recipes', icon: 'undo' as const, apart: true, onPress: () => showRecipe(recipe.id) }
        : { label: 'Hide from my recipes', icon: 'close' as const, apart: true, onPress: () => { goBack(); remove(recipe); } },
  ];

  const light = !barSolid && !!recipe.image;

  return (
    <View style={styles.page}>
      {/* Light only while the photo is behind the clock. */}
      <StatusBar style={light ? 'light' : 'dark'} animated />
      <Animated.View style={[styles.controls, { paddingTop: insets.top + 8 }, barStyle]} testID="detail-controls">
        <Round icon="back" label="Back" onPress={goBack} />
        <View style={styles.controlsRight}>
          <HeartPop on={fav}>
            <Round icon={fav ? 'heartFill' : 'heart'} tint={fav ? roles.danger : undefined} label={fav ? 'Remove from favorites' : 'Add to favorites'} onPress={onFavorite} />
          </HeartPop>
          <Round icon="share" label="Share recipe" onPress={() => void onShare()} />
          <Round icon="more" label="More" onPress={() => setMenuOpen(true)} />
        </View>
      </Animated.View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} overScrollMode="never" contentInsetAdjustmentBehavior="never" keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: footer + 16 }}>
        <View style={{ width, height: heroHeight, backgroundColor: color.fill }} testID="hero">
          <Animated.View style={[{ width, height: heroHeight }, heroStyle]}>
            <PhotoFrame recipe={recipe} hero iconSize={64} radius={0} style={{ width, height: heroHeight }} />
          </Animated.View>
          {!!recipe.image && <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} style={styles.shade} />}
          {/* What sits on the photo stays above the sheet's edge. */}
          <View pointerEvents="box-none" style={[styles.onHero, { height: heroHeight - OVERLAP }]}>
            {imported && <ImportedPhotoOverlay recipe={recipe} ownPhoto={usingOwnPhoto} />}
            {recipe.custom && !imported && !recipe.image && <Button label="Add a photo" kind="outline" small onPress={() => void pickOwnPhoto()} style={styles.heroButton} testID="add-photo" />}
          </View>
        </View>

        <View style={styles.body}>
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
          {/* The photo stays clean; how long it has waited is one small chip. */}
          {!!dust && (
            <View style={styles.dustChip} accessible accessibilityLabel={dust.label} testID="dust-chip">
              <Text maxFontSizeMultiplier={1.2} style={styles.dustChipText}>{dust.label}</Text>
            </View>
          )}
          {/* The whole title, however long: it wraps, and a title of more than 3 lines is set a size smaller (and stays so). */}
          <Text style={[titleSmall || recipe.title.length > Math.floor(width / 22) * 3 ? type.l : type.xl, styles.title]} onTextLayout={(e) => e.nativeEvent.lines.length > 3 && setTitleSmall(true)} accessibilityRole="header">
            {recipe.title}
          </Text>

          <View style={styles.stats} testID="recipe-facts">
            <View style={styles.stat} accessible accessibilityLabel={`Time: ${duration(recipe.minutes)}${recipe.difficulty ? `, level: ${recipe.difficulty}` : ''}`}>
              <Text style={[type.number, styles.value]} numberOfLines={1} adjustsFontSizeToFit>
                {recipe.minutes}
              </Text>
              <Text style={[type.footnote, styles.mute]} numberOfLines={1} adjustsFontSizeToFit>
                {recipe.difficulty ? `min · ${recipe.difficulty}` : 'minutes'}
              </Text>
            </View>
            <View style={[styles.stat, styles.statLine, styles.servings]}>
              <Stepper value={servings} onChange={setServings} />
            </View>
            {/* No calories known: left out, never "0 kcal". */}
            {recipe.calories > 0 && (
              <View style={[styles.stat, styles.statLine]} accessible accessibilityLabel={`${recipe.calories} kilocalories per serving, estimated`}>
                <Text style={[type.number, styles.value]} numberOfLines={1} adjustsFontSizeToFit>
                  {recipe.calories}
                </Text>
                <Text style={[type.footnote, styles.mute]} numberOfLines={1} adjustsFontSizeToFit>
                  {compact ? 'kcal, est.' : 'kcal each, est.'}
                </Text>
              </View>
            )}
          </View>

          <View style={[styles.history, !history.length && !note && styles.historyEmpty]}>
            {!!stampDate && history.some((c) => c.date === stampDate) && (
              <Text style={[type.bodyBold, { paddingTop: 4 }]} testID="recipe-cooked-on">{`You cooked this on ${new Date(stampDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.`}</Text>
            )}
            {history.length > 0 && (
              <View style={styles.stamps} testID="recipe-history">
                {history.slice(-4).map((c) => {
                  const stamp = dinnerStamp(c);
                  return <Stamp key={c.date} size={40} seed={stamp.seed} day={stamp.day} month={stamp.month} />;
                })}
                <Text style={styles.cookedTimes}>{history.length === 1 ? 'Cooked once' : `Cooked ${history.length} times`}</Text>
              </View>
            )}
            {/* A row that opens a small sheet to write in (a field here opened the keyboard by accident). */}
            <Pressable onPress={editNote} accessibilityRole="button" accessibilityLabel={note ? `My notes: ${note}. Edit` : 'Add a note'} style={styles.noteRow} testID="notes-row">
              <Icon name="edit" size={14} color={color.ink2} />
              <Text style={[type.callout, styles.noteText, !note && styles.mute]}>
                {note ? (
                  <>
                    Your note: <Text style={styles.bold}>“{note}”</Text>
                  </>
                ) : (
                  'Add a note: swaps, tweaks, who loved it'
                )}
              </Text>
            </Pressable>
          </View>

          <Animated.View onLayout={(e) => tabsTop.set(heroHeight - OVERLAP + e.nativeEvent.layout.y)} style={[styles.tabs, stickyStyle]} testID="recipe-tabs">
            <View style={styles.segments} accessibilityRole="tablist">
              {TABS.map((x) => (
                <Pressable
                  key={x.value}
                  onPress={() => {
                    haptics.select();
                    setTab(x.value);
                  }}
                  style={[styles.segment, tab === x.value && styles.segmentOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === x.value }}
                  testID={x.testID}>
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.segmentText, tab === x.value && { color: color.paper }]}>
                    {x.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Animated.View>

          {tab === 'ingredients' && (
            <View testID="tab-ingredients">
              <View style={styles.sectionHead}>
                <Text style={type.m} accessibilityRole="header">
                  Ingredients
                </Text>
                {listed.length > 0 && have > 0 && (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.have} testID="at-home-count">{`You have ${have} of ${listed.length}`}</Text>
                    {/* Salt, pepper and water show ticked in the list below but are never counted: say so. */}
                    {listed.length < recipe.ingredients.length && <Text style={[type.footnote, styles.mute]} testID="at-home-basics">{`${recipe.ingredients.length - listed.length} basic${recipe.ingredients.length - listed.length === 1 ? '' : 's'} not counted`}</Text>}
                  </View>
                )}
              </View>
              {listed.length > 0 && have === 0 && <Text style={[type.footnote, styles.mute]}>Tap the circles for what you have at home.</Text>}
              {/* Under headings ("Marinade", "Glaze") when the recipe has parts. */}
              {sections.map((part) => (
                <View key={part.title ?? ''}>
                  {part.title && <Text style={styles.part}>{part.title}</Text>}
                  {part.rows.map(({ item, source: ing, index: i }) => {
                    const shown = amountFor(ing, servings, recipe.servings, units);
                    const label = ingredientLabel(item.name, shown);
                    const staple = isStaple(ing.name);
                    // Salt, pepper and water are always at home.
                    const home = staple || atHome(ing.name);
                    return (
                      <Pressable
                        key={`${ing.id}-${i}`}
                        onPress={staple ? undefined : () => toggleHome(ing.name)}
                        disabled={staple}
                        accessibilityRole="checkbox"
                        aria-checked={home}
                        accessibilityLabel={`${shown.text} ${label}${ing.estimated ? ', estimated amount' : ''}${home ? ', at home' : ''}`.trim()}
                        style={styles.ingredient}
                        testID={`ing-row-${ing.id}`}>
                        <View style={[styles.circle, home && styles.circleOn]}>{home && <Tick size={14} color={color.paper} />}</View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.ingLine}>
                            <Text style={[type.body, { flex: 1 }, home ? styles.mute : styles.bold]}>{label}</Text>
                            {/* An estimated amount is grey (the line at the end of the list explains). */}
                            <Text style={[type.body, styles.amount, ing.estimated && styles.mute]} numberOfLines={1} testID={`qty-${ing.id}`}>
                              {shown.text}
                            </Text>
                          </View>
                          {item.note ? <Text style={[type.footnote, styles.mute]}>{item.note}</Text> : null}
                        </View>
                      </Pressable>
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
                <View key={i} style={styles.step} accessible accessibilityLabel={`Step ${i + 1}. ${stepFor(step)}`}>
                  <Text style={[type.m, styles.stepNumber]}>{i + 1}</Text>
                  <View style={{ flex: 1, gap: 4 }}>
                    <StepText text={keepTogether(stepFor(step))} ingredients={recipe.ingredients} amountOf={(ing) => `${amountFor(ing, servings, recipe.servings, units).text} ${ing.name}`.trim()} style={type.body} />
                  </View>
                </View>
              ))}
              {estSteps && estimatedLine}
            </View>
          )}

          {tab === 'nutrition' && <Nutrition recipe={recipe} proteinGoal={isPro && goalsOn(goals) ? goals.protein : undefined} />}

          {/* Never a dead end: three more to try. */}
          {alsoLike.length > 0 && (
            <>
              <Text style={[type.m, styles.h2]} accessibilityRole="header">
                You might also like
              </Text>
              <HorizontalList gap={12} contentStyle={{ paddingBottom: 8, paddingTop: 8, paddingRight: 8 }} testID="also-like">
                {alsoLike.map((r) => (
                  <RecipeTile key={r.id} recipe={r} width={150} plate dust={dustOf(r)} />
                ))}
              </HorizontalList>
            </>
          )}
        </View>
      </Animated.ScrollView>

      <MoreMenu visible={menuOpen} onClose={() => setMenuOpen(false)} top={insets.top + 60} rows={menuRows} />

      {/* The two actions; the page fades out under them. */}
      <View style={[styles.footer, compact && { gap: 8 }, { paddingBottom: Math.max(insets.bottom + 6, 16) }]} onLayout={(e) => setFooter(Math.round(e.nativeEvent.layout.height))} testID="recipe-actions">
        <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', color.paper]} style={styles.footerFade} />
        <Button
          label={missing > 0 ? `Add ${missing} to list` : 'Add to list'}
          kind="outline"
          small={compact}
          tight={compact}
          onPress={() => pushOnce({ pathname: '/add-to-list', params: { recipe: recipe.id, servings: String(servings) } })}
          testID="add-missing"
        />
        <Button label="Start cooking" small={compact} tight={compact} onPress={() => pushOnce({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })} style={{ flex: 1 }} testID="cook-now" />
      </View>
    </View>
  );
}

/** A white round button that reads on any photo. */
function Round({ icon, label, onPress, tint }: { icon: IconName; label: string; onPress: () => void; tint?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.round} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={19} color={tint ?? color.ink} />
    </Pressable>
  );
}

const servingsLabel = (n: number) => `${n} ${n === 1 ? 'serving' : 'servings'}`;

/** The servings in the facts row: − 4 +. */
function Stepper({ value, onChange, min = 1, max = 24 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const step = (d: number) => {
    const n = Math.min(max, Math.max(min, value + d));
    if (n !== value) {
      haptics.select();
      onChange(n);
    }
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Servings"
      accessibilityValue={{ min, max, now: value, text: servingsLabel(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      testID="servings-stepper">
      <View style={styles.stepper}>
        <Pressable onPress={() => step(-1)} hitSlop={10} style={styles.stepButton} accessibilityRole="button" accessibilityLabel="Fewer servings">
          <Icon name="minus" size={13} color={value <= min ? color.ink3 : color.ink} />
        </Pressable>
        <Text maxFontSizeMultiplier={1.1} style={[type.number, styles.value, styles.count]}>
          {value}
        </Text>
        <Pressable onPress={() => step(1)} hitSlop={10} style={styles.stepButton} accessibilityRole="button" accessibilityLabel="More servings">
          <Icon name="plus" size={13} color={value >= max ? color.ink3 : color.ink} />
        </Pressable>
      </View>
      <Text style={[type.footnote, styles.mute]} testID="servings-label">
        {value === 1 ? 'serving' : 'servings'}
      </Text>
    </View>
  );
}

/** A link to where a non-imported recipe came from. */
function SourceLink({ url, onOpen }: { url: string; onOpen: () => void }) {
  return (
    <Pressable onPress={onOpen} hitSlop={8} accessibilityRole="link" accessibilityLabel={`Open original recipe at ${hostOf(url)}`} style={styles.source}>
      <Icon name="link" size={13} color={color.ink2} />
      <Text numberOfLines={1} style={styles.sourceText}>
        {hostOf(url)}
      </Text>
    </Pressable>
  );
}

/** Per-serving nutrition: calories, then each macro with grams, its share and a bar. */
function Nutrition({ recipe, proteinGoal }: { recipe: Recipe; proteinGoal?: number }) {
  const { protein, carbs, fat } = recipe.nutrition;
  const [pP, pC, pF] = macroPercents(protein, carbs, fat);
  const rows = [
    { label: 'Protein', grams: protein, pct: pP, color: color.ink },
    { label: 'Carbs', grams: carbs, pct: pC, color: color.butterDeep },
    { label: 'Fat', grams: fat, pct: pF, color: color.basil },
  ];
  return (
    <View style={{ paddingTop: 16, gap: 20 }} testID="tab-nutrition" accessible accessibilityLabel={`${recipe.calories} calories, ${protein} grams protein, ${carbs} grams carbs, ${fat} grams fat per serving`}>
      <Text style={type.l}>
        {nb(recipe.calories, 'kcal')}
        <Text style={[type.body, styles.mute]}> per serving</Text>
      </Text>
      {!!recipe.servingSize && (
        <Text style={[type.callout, styles.mute, { marginTop: -12 }]} testID="serving-size">
          {`1 serving ≈ ${keepTogether(recipe.servingSize)}`}
        </Text>
      )}
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[type.callout, styles.bold]}>{r.label}</Text>
            <Text style={[type.callout, styles.bold]}>
              {nb(r.grams, 'g')} · {r.pct}%
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fillBar, { width: `${r.pct}%`, backgroundColor: r.color }]} />
          </View>
        </View>
      ))}
      {proteinGoal ? (
        <Text style={[type.footnote, styles.mute]}>
          {Math.round((protein / proteinGoal) * 100)}% of your {nb(proteinGoal, 'g')} daily protein goal
        </Text>
      ) : null}
      {!!recipe.nutritionBreakdown?.length && (
        <View style={{ gap: 4 }} testID="nutrition-breakdown">
          <Text style={[type.callout, styles.bold]}>Included in the kcal</Text>
          {recipe.nutritionBreakdown.map((b) => (
            <View key={b.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[type.footnote, { flex: 1 }]}>{b.name}</Text>
              <Text style={type.footnote}>{nb(b.calories, 'kcal')}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={[type.footnote, styles.mute]}>{'Per serving, estimated from the ingredients. Not medical advice.'}</Text>
    </View>
  );
}

const DANGER = '#C4210C';

/** The ⋯ menu: save to a cookbook, edit, report and the like. */
function MoreMenu({ visible, onClose, top, rows }: { visible: boolean; onClose: () => void; top: number; rows: { label: string; hint?: string; icon: IconName; onPress: () => void; destructive?: boolean; apart?: boolean }[] }) {
  return (
    // Springs out of the ⋯ button's corner (top right) and back.
    <Popover visible={visible} onClose={onClose} style={[styles.menu, { top }]}>
        <View style={styles.menuFace} accessibilityRole="menu">
          {rows.map((r) => (
            <View key={r.label}>
              {r.apart && <View style={styles.menuLine} />}
              <PressableScale
                onPress={() => {
                  onClose();
                  r.onPress();
                }}
                accessibilityLabel={r.hint ? `${r.label}. ${r.hint}` : r.label}
                accessibilityRole="menuitem"
                style={[styles.menuRow, !!r.hint && styles.menuRowTall]}
              >
                <Icon name={r.icon} size={18} color={r.destructive ? DANGER : color.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.body, r.destructive && { color: DANGER }]}>{r.label}</Text>
                  {!!r.hint && <Text style={[type.footnote, { color: r.destructive ? DANGER : color.ink2 }]}>{r.hint}</Text>}
                </View>
              </PressableScale>
            </View>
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
  page: { flex: 1, backgroundColor: color.paper },
  gone: { flex: 1, justifyContent: 'center', gap: 8, padding: 24, backgroundColor: color.paper },
  mute: { color: color.ink2 },
  bold: { fontWeight: '600' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, height: 120 },
  onHero: { position: 'absolute', left: 0, right: 0, top: 0 },
  heroButton: { position: 'absolute', right: 16, bottom: 16 },
  controls: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1 },
  controlsRight: { flexDirection: 'row', gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 10px rgba(0,0,0,0.15)' },
  body: { marginTop: -OVERLAP, paddingHorizontal: 16, paddingTop: 20, backgroundColor: color.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous' },
  source: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: 6, height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: color.fill },
  sourceText: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: color.ink2 },
  dustChip: { alignSelf: 'flex-start', height: 26, paddingHorizontal: 11, borderRadius: 13, justifyContent: 'center', backgroundColor: color.fill, marginTop: 8 },
  dustChipText: { fontSize: 13, fontWeight: '600', color: color.ink2 },
  title: { marginTop: 8 },
  stats: { flexDirection: 'row', marginTop: 14, borderTopWidth: 1.5, borderTopColor: color.ink },
  stat: { flex: 1, minWidth: 0, marginTop: 9 },
  statLine: { borderLeftWidth: 1, borderLeftColor: color.line, paddingLeft: 12 },
  servings: { flex: 1.15 },
  value: { fontSize: 28, lineHeight: 32 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepButton: { width: 26, height: 26, borderRadius: 13, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 24, textAlign: 'center' },
  history: { marginTop: 16, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#FFF7D6' },
  historyEmpty: { backgroundColor: color.fill },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 2, paddingTop: 4 },
  cookedTimes: { marginLeft: 6, fontSize: 13, fontWeight: '600', color: color.ink },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingVertical: 6 },
  noteText: { flex: 1 },
  // Full width, so nothing shows beside it while it's stuck under the top bar.
  tabs: { zIndex: 2, marginTop: 10, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: color.paper },
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: color.fill },
  segment: { flex: 1, minHeight: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: color.ink },
  segmentText: { fontSize: 14, fontWeight: '600', color: color.ink },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 8 },
  have: { fontSize: 13, fontWeight: '600', color: color.basilText },
  part: { marginTop: 16, fontSize: 15, fontWeight: '700', color: color.ink2 },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#CFCBC2', alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: color.basil, borderColor: color.basil },
  ingLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  amount: { maxWidth: 120, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' },
  step: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.line },
  stepNumber: { width: 26 },
  track: { height: 8, borderRadius: 4, backgroundColor: color.fill, overflow: 'hidden' },
  fillBar: { height: 8, borderRadius: 4 },
  estLine: { marginTop: 16, alignSelf: 'flex-start' },
  estRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h2: { marginTop: 32, marginBottom: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 8, backgroundColor: color.paper },
  footerFade: { position: 'absolute', left: 0, right: 0, top: -24, height: 24 },
  menu: { position: 'absolute', right: 16, width: 260, maxWidth: '90%' },
  menuFace: { backgroundColor: color.paper, borderRadius: 24, borderCurve: 'continuous', paddingVertical: 8, boxShadow: '0px 12px 32px -8px rgba(0,0,0,0.3)' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 48 },
  menuRowTall: { paddingVertical: 8, minHeight: 56 },
  menuLine: { height: 1, backgroundColor: color.line, marginVertical: 6, marginHorizontal: 16 },
});

export default withProfiler('Recipe', RecipeScreen);
