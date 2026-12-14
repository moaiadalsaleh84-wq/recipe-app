/**
 * The recipe page (redesign 03): the photo edge to edge with back / share / heart floating on it,
 * the creator credit, the title, chips, a stats row, and three tabs: Ingredients (tick what you have
 * at home), Steps and Nutrition. At the bottom: "Add 3 to list" (what's missing) and
 * "Start cooking", over a soft fade.
 */
import { Link, router, useLocalSearchParams } from 'expo-router';
import { withProfiler } from '../../lib/devProfiler';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { scheduleOnRN } from 'react-native-worklets';
import { startTransition, useEffect, useState } from 'react';
import { Share, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Text';
import Animated, { Extrapolation, interpolate, interpolateColor, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Popover } from '../../components/Menu';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { PressableScale } from '../../components/ui/PressableScale';
import { RecipeCard } from '../../components/ui/RecipeCard';
import { mainIngredient } from '../../lib/bonus';
import { useToast } from '../../components/ui/Toast';
import { EmptyState } from '../../components/ui';
import { ImportHint, ImportedPhotoOverlay, RecipeByRow, chooseOwnPhoto, isImported, useOpenLink } from '../../components/ImportCredit';
import { needsPhotoRetry, retryImportDetails } from '../../lib/importRetry';
import { Bar, Divider, MonoLabel, RoundButton, StatsRow, Tag } from '../../components/night';
import { goalsOn, type Recipe, type Units } from '../../data/mock';
import { haptics } from '../../lib/haptics';
import { pickPhoto } from '../../lib/photos';
import { BottomSheet } from '../../components/BottomSheet';
import { convertStepText } from '../../lib/units';
import { amountFor, ingredientLabel } from '../../lib/scale';
import { isStaple, pantryHas } from '../../lib/pantry';
import { XP } from '../../lib/progress';
import { recipeChips } from '../../lib/tonight';
import { useStore } from '../../state/store';
import { macroPercents } from '../../lib/percent';
import { alpha, fonts, night, roles, shade, useTheme, typography, radii } from '../../theme';
import { duration, keepTogether, nb } from '../../lib/text';
import { PhotoFrame } from '../../components/PhotoFrame';
import { useAdminMode } from '../../lib/discoverApi';
import { useDiscoverSave } from '../../components/DiscoverCard';
import { HorizontalList } from '../../components/HorizontalList';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';

type Tab = 'ingredients' | 'steps' | 'nutrition';

function RecipeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe, isFavorite, toggleFavorite, units, notes, setNote, cookbooks, favorites, deleteRecipe, setRecipeImage, goals, profile, isPro, allRecipes, fun, markImportHintSeen, updateRecipe, pantry, addPantry, removePantry } = useStore();
  const recipe = getRecipe(id);
  const openLink = useOpenLink();
  const { save: saveDiscover } = useDiscoverSave();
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
  const [cookW, setCookW] = useState(0);
  const admin = useAdminMode();
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The top (photo, title, stats) renders at once; the rest a frame later, interruptibly.
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => startTransition(() => setRest(true)));
    return () => cancelAnimationFrame(raf);
  }, []);
  const [noteDraft, setNoteDraft] = useState(recipe ? notes[recipe.id] ?? '' : '');

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // The photo: full width, a little taller than 4:5 of the width (393 → 322pt, like the mockup).
  const heroHeight = Math.round(width * 0.82);
  // Once the photo has scrolled up under the buttons, a solid bar fades in behind them.
  const barThreshold = Math.max(80, heroHeight - insets.top - 56);
  const barStyle = useAnimatedStyle(() => {
    const p = interpolate(scrollY.get(), [barThreshold - 40, barThreshold], [0, 1], Extrapolation.CLAMP);
    return { backgroundColor: interpolateColor(p, [0, 1], [alpha(roles.bg, 0), night.bg]), borderBottomColor: interpolateColor(p, [0, 1], [alpha(roles.line, 0), roles.line]) };
  });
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
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.colors.background }}>
        <EmptyState icon="fork" fox="oops" title="Oops, that recipe’s gone" message="It may have been removed." action={{ label: 'Back to recipes', onPress: goBack }} />
      </View>
    );
  }

  // A Discover recipe you haven't saved: the heart saves it to your recipes.
  const fromDiscover = !!recipe.discover;
  const onSaveDiscover = async () => {
    const newId = await saveDiscover(recipe.discover!.id, recipe.sourceUrl ?? '');
    if (newId) router.replace({ pathname: '/recipe/[id]', params: { id: newId } });
  };
  const discoverId = recipe.discover?.id ?? recipe.discoverId;
  const fav = isFavorite(recipe.id);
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

  // At home: ticking an ingredient puts it in your pantry (so every screen agrees); unticking
  // takes out whatever covered it.
  const listed = recipe.ingredients.filter((i) => !isStaple(i.name));
  const atHome = (name: string) => pantryHas(pantry, name);
  const have = listed.filter((i) => atHome(i.name)).length;
  const missing = listed.length - have;
  const toggleHome = (name: string) => {
    // Ticking something at home: a medium tap. Unticking: a light one.
    if (atHome(name)) {
      haptics.tap();
      pantry.filter((p) => pantryHas([p], name)).forEach(removePantry);
    } else {
      haptics.medium();
      addPantry(name);
    }
  };

  const onFavorite = () => {
    if (fromDiscover) return void onSaveDiscover();
    const now = toggleFavorite(recipe.id);
    if (now) haptics.success();
    else haptics.tap();
  };
  const onShare = async () => {
    try {
      await Share.share({ title: recipe.title, message: shareText(recipe, servings, units) });
    } catch {
      toast({ message: 'Sharing isn’t available on this device', tone: 'warning' });
    }
  };
  const onDelete = () => {
    deleteRecipe(recipe.id);
    router.dismissTo('/');
    toast({ message: `Deleted ${recipe.title}`, icon: 'trash', tone: 'info' });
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
      toast({ message: 'Oops, your photos wouldn’t open', tone: 'warning' });
    }
  };
  const retryPhoto = async () => {
    const patch = await retryImportDetails(recipe);
    if (patch) {
      updateRecipe(recipe.id, patch);
      toast({ message: patch.importedImage ? 'Got the photo.' : 'Found the creator. Still no photo.', icon: 'check' });
    } else toast({ message: 'Still no photo. Try again in a bit.', tone: 'warning' });
  };
  const usingOwnPhoto = !!recipe.image && !(recipe.importedImage && typeof recipe.image === 'object' && recipe.image.uri === recipe.importedImage.card);

  // Imported recipes: what the AI had to suggest. Only shown when something was.
  const estAmounts = recipe.ingredients.some((i) => i.estimated);
  const estSteps = !!recipe.stepMeta?.some((m) => m.estimated);
  const estOther = !!recipe.estimated?.servings || !!recipe.estimated?.time;
  const estParts = [estAmounts && 'amounts', estSteps && 'steps'].filter(Boolean) as string[];
  const estimatedNote = estParts.length || estOther ? `Some ${estParts.length ? estParts.join(' and ') : 'details'} were estimated. Check before cooking.` : null;

  // Everything else lives in the ⋯ menu, which only shows when there's something in it.
  const menuRows = [
    ...(admin && imported && recipe.custom && recipe.sourceUrl ? [{ label: 'Publish to Discover (admin)', icon: 'crown' as const, onPress: () => router.push({ pathname: '/publish/[id]', params: { id: recipe.id } }) }] : []),
    ...(!fromDiscover ? [{ label: inCookbooks > 0 ? 'Saved to a cookbook' : 'Save to a cookbook', icon: inCookbooks > 0 ? ('bookmarkFill' as const) : ('bookmark' as const), onPress: () => router.push({ pathname: '/save-to-cookbook', params: { id: recipe.id } }) }] : []),
    ...(recipe.custom ? [{ label: 'Edit recipe', icon: 'edit' as const, onPress: () => router.push({ pathname: '/recipe/new', params: { edit: recipe.id } }) }] : []),
    ...(imported && recipe.creatorUrl ? [{ label: 'Open creator’s profile', icon: 'people' as const, onPress: () => openLink(recipe.creatorUrl) }] : []),
    ...(needsPhotoRetry(recipe) ? [{ label: 'Retry photo', icon: 'camera' as const, onPress: () => void retryPhoto() }] : []),
    ...(usingOwnPhoto && recipe.importedImage ? [{ label: 'Use imported photo', icon: 'undo' as const, onPress: () => setRecipeImage(recipe.id, { uri: recipe.importedImage!.card }) }] : []),
    ...(recipe.custom && !imported && recipe.image ? [{ label: 'Change photo', icon: 'camera' as const, onPress: () => void pickOwnPhoto() }] : []),
    ...(imported && !recipe.discover ? [{ label: 'Use my own photo', icon: 'camera' as const, onPress: () => void onOwnPhoto() }] : []),
    ...(discoverId ? [{ label: 'Report', icon: 'flag' as const, onPress: () => router.push({ pathname: '/report/[id]', params: { id: discoverId } }) }] : []),
    ...(recipe.custom ? [{ label: 'Delete recipe', icon: 'trash' as const, destructive: true, onPress: () => setConfirmDelete(true) }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <StatusBar style="light" animated />
      {/* Back, share and heart float over the photo on see-through dark circles. */}
      <Animated.View style={[styles.controls, { paddingTop: insets.top + 8 }, barStyle]} testID="detail-controls">
        <RoundButton icon="back" label="Back" onPhoto={!barSolid} onPress={goBack} />
        <View style={styles.controlsRight}>
          <RoundButton icon="share" label="Share recipe" onPhoto={!barSolid} onPress={() => void onShare()} />
          <RoundButton
            icon={fav ? 'heartFill' : 'heart'}
            color={fav ? night.pink : night.text}
            label={fromDiscover ? 'Save to your recipes' : fav ? 'Remove from favorites' : 'Save to favorites'}
            onPhoto={!barSolid}
            onPress={onFavorite}
          />
          {recipe.custom || discoverId || admin ? <RoundButton icon="more" label="More" onPhoto={!barSolid} onPress={() => setMenuOpen(true)} /> : null}
        </View>
      </Animated.View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" contentInsetAdjustmentBehavior="never" keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <View style={{ width, height: heroHeight }} testID="hero">
          {/* Where a recipe card's photo zooms to (iPhone, iOS 18+). */}
          <Link.AppleZoomTarget>
            <PhotoFrame recipe={recipe} hero iconSize={64} radius={0} style={{ width, height: heroHeight }}>
              {/* A soft shade behind the clock and the buttons only. */}
              <LinearGradient pointerEvents="none" colors={[shade(0.35), shade(0)]} style={[styles.heroTop, { height: insets.top + 64 }]} />
              {imported && !recipe.discover && <ImportedPhotoOverlay recipe={recipe} ownPhoto={usingOwnPhoto} />}
            </PhotoFrame>
          </Link.AppleZoomTarget>
          {recipe.custom && !imported && !recipe.image && <Button label="Add a photo" icon="camera" size="small" kind="secondary" onPress={() => void pickOwnPhoto()} style={styles.heroButton} testID="add-photo" />}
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
          <Text style={[t.type.hero, t.noWidows.style, { color: t.colors.label, marginTop: 6 }]} {...t.noWidows.props} accessibilityRole="header">
            {recipe.title}
          </Text>
          <View style={styles.chips}>
            {recipeChips(recipe).map((c) => (
              <Tag key={c.label} label={c.label} accent={c.accent} />
            ))}
          </View>
          {estimatedNote && (
            <View style={[styles.estBanner, { backgroundColor: t.night.saffronTint }]} testID="estimated-banner" accessibilityRole="alert">
              <Icon name="info" size={18} color={t.night.saffron} />
              <Text style={[t.type.subhead, { color: t.colors.label, flex: 1 }]}>{estimatedNote}</Text>
            </View>
          )}
          <StatsRow
            style={{ marginTop: 20 }}
            items={[
              // No "~" for an estimate: in this font it read as a minus ("-1 h 15 min"). The banner above says it's estimated.
              { label: 'Time', value: duration(recipe.minutes), color: night.sky },
              { label: 'Calories', value: nb(recipe.calories, 'kcal'), color: night.pink },
              { label: 'Level', value: recipe.difficulty, color: night.lilac },
            ]}
          />
          {!!recipe.servingSize && (
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 8 }]} testID="serving-size">
              {`1 serving ≈ ${keepTogether(recipe.servingSize)}`}
            </Text>
          )}

          <Tabs value={tab} onChange={setTab} />

          {rest && tab === 'ingredients' && (
            <View testID="tab-ingredients">
              {/* The servings on their own row; the at-home hint on its own line under it (it never wraps beside the stepper). */}
              <View style={styles.servingsRow}>
                <Text style={[t.type.item, { color: t.colors.label, flex: 1 }]}>Servings</Text>
                <Stepper value={servings} onChange={setServings} />
              </View>
              {listed.length > 0 && (
                <Text style={[t.type.subhead, { color: have > 0 ? night.green : t.colors.secondaryLabel, marginBottom: 8 }]} testID="at-home-count">
                  {/* Nothing ticked yet: say what the circles are for, instead of a bare "0 of 6". */}
                  {have > 0 ? `${have} of ${listed.length} at home` : 'Tap the circles for what you have at home'}
                </Text>
              )}
              {/* An import that only brought one or two ingredients (the steps need more): say so and offer the fix. */}
              {recipe.custom && recipe.ingredients.length < 3 && recipe.steps.length >= 2 && (
                <View style={[styles.fewNote, { backgroundColor: night.amberTint }]} testID="few-ingredients">
                  <Text style={[t.type.subhead, { color: t.colors.label }]}>
                    {recipe.ingredients.length === 0 ? 'No ingredients came through from the original. ' : `Only ${recipe.ingredients.length} ${recipe.ingredients.length === 1 ? 'ingredient' : 'ingredients'} came through from the original. `}
                    Add the rest so Get ready and your list are right.
                  </Text>
                  <Button kind="secondary" size="small" label="Add ingredients" icon="edit" onPress={() => router.push({ pathname: '/recipe/new', params: { edit: recipe.id } })} style={{ alignSelf: 'flex-start', marginTop: 10 }} testID="few-ingredients-edit" />
                </View>
              )}
              {recipe.ingredients.map((ing, i) => {
                const shown = amountFor(ing, servings, recipe.servings, units);
                const label = ingredientLabel(ing.name, shown);
                const staple = isStaple(ing.name);
                const home = !staple && atHome(ing.name);
                return (
                  <View key={`${ing.id}-${i}`}>
                    <Divider />
                    <PressableScale
                      onPress={staple ? undefined : () => toggleHome(ing.name)}
                      haptic={null}
                      disabled={staple}
                      dimWhenDisabled={false}
                      accessibilityRole="checkbox"
                      aria-checked={home}
                      accessibilityLabel={`${shown.text} ${label}${home ? ', at home' : ''}`.trim()}
                      style={styles.ingredient}
                      testID={`ing-row-${ing.id}`}
                    >
                      {staple ? <View style={{ width: 28 }} /> : <Checkbox checked={home} />}
                      {/* Name left, amount right: the same layout as Cook mode and Groceries. */}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[t.type.item, { color: t.colors.label }]}>{label}</Text>
                        {ing.note || ing.estimated ? (
                          <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>
                            {[ing.estimated ? 'est.' : '', ing.note ?? ''].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      {home && (
                        <View style={styles.homeTag}>
                          <View style={[styles.dot, { backgroundColor: night.green }]} />
                          <Text style={[t.type.subhead, { color: night.green, fontFamily: fonts.interMedium }]}>At home</Text>
                        </View>
                      )}
                      <Text style={[t.type.mono, styles.amount, { color: t.colors.label }]} numberOfLines={1} testID={`qty-${ing.id}`}>
                        {shown.text}
                      </Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          )}

          {rest && tab === 'steps' && (
            <View testID="tab-steps">
              {recipe.steps.map((step, i) => (
                <View key={i}>
                  {i > 0 && <Divider />}
                  <View style={styles.step} accessible accessibilityLabel={`Step ${i + 1}. ${stepFor(step)}`}>
                    <Text style={[t.type.mono, { color: night.pink, width: 30 }]}>{String(i + 1).padStart(2, '0')}</Text>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[t.type.item, { color: t.colors.label }]}>{keepTogether(stepFor(step))}</Text>
                      {recipe.stepMeta?.[i]?.estimated && <MonoLabel color={night.saffron}>est.</MonoLabel>}
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          {rest && tab === 'nutrition' && <Nutrition recipe={recipe} proteinGoal={isPro && goalsOn(goals) ? goals.protein : undefined} />}

          {rest && (
            <>
              <Text style={[t.type.title2, styles.h2, { color: t.colors.label }]} accessibilityRole="header">
                My notes
              </Text>
              <TextInput
                maxFontSizeMultiplier={1.3}
                value={noteDraft}
                onChangeText={setNoteDraft}
                onBlur={() => {
                  if ((notes[recipe.id] ?? '') !== noteDraft) {
                    setNote(recipe.id, noteDraft);
                    toast({ message: 'Noted!', icon: 'notes' });
                  }
                }}
                placeholder="Swaps, tweaks, who loved it…"
                placeholderTextColor={t.colors.tertiaryLabel}
                multiline
                accessibilityLabel="My notes for this recipe"
                style={[t.type.body, styles.notes, { color: t.colors.label, backgroundColor: t.night.card }]}
              />
              {/* Never a dead end: three more to try. */}
              {alsoLike.length > 0 && (
                <>
                  <Text style={[t.type.title2, styles.h2, { color: t.colors.label }]} accessibilityRole="header">
                    You might also like
                  </Text>
                  <HorizontalList gap={12} contentStyle={{ paddingBottom: 6 }} testID="also-like">
                    {alsoLike.map((r) => (
                      <RecipeCard key={r.id} recipe={r} width={160} />
                    ))}
                  </HorizontalList>
                </>
              )}
            </>
          )}
        </View>
      </Animated.ScrollView>

      <MoreMenu visible={menuOpen} onClose={() => setMenuOpen(false)} top={insets.top + 60} rows={menuRows} />
      <BottomSheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} accessibilityLabel="Delete this recipe?">
        {(close) => (
          <View style={styles.sheet}>
            <Text style={[t.type.title2, { color: t.colors.label }]}>{`Delete ${recipe.title}?`}</Text>
            <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>It leaves your Cookbook and your plan. This can’t be undone.</Text>
            <Button label="Delete recipe" color={t.colors.destructive} onPress={onDelete} testID="confirm-delete" />
            <Button label="Keep it" kind="secondary" onPress={close} />
          </View>
        )}
      </BottomSheet>

      {/* The two actions, over a soft fade so the list slides under them. */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <LinearGradient pointerEvents="none" colors={[alpha(roles.bg, 0), night.bg]} style={styles.fade} />
        {/* Secondary: the smaller button text, so "Start cooking" (the main action) keeps its full size. */}
        <Button
          kind="secondary"
          size="small"
          icon="cart"
          label={missing > 0 ? `Add ${missing} to list` : 'Add to list'}
          accessibilityLabel={missing > 0 ? `Add the ${missing} missing ingredients to your list` : 'Add ingredients to your list'}
          onPress={() => router.push({ pathname: '/add-to-list', params: { recipe: recipe.id, servings: String(servings) } })}
          faceStyle={{ paddingHorizontal: 12, gap: 6, minHeight: 56 }}
          testID="add-missing"
        />
        {/* The XP badge only when the button has room for it next to the full label (it depends on the "Add" button too). */}
        <View style={{ flex: 1 }} onLayout={(e) => setCookW(e.nativeEvent.layout.width)}>
          <Button label="Start cooking" badge={cookW >= 226 ? `+${XP.cooked} XP` : undefined} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })} faceStyle={{ paddingHorizontal: 14 }} testID="cook-now" />
        </View>
      </View>
    </View>
  );
}

/** Ingredients · Steps · Nutrition, with a pink line under the open one. */
function Tabs({ value, onChange }: { value: Tab; onChange: (t: Tab) => void }) {
  const t = useTheme();
  const tabs: { id: Tab; label: string }[] = [
    { id: 'ingredients', label: 'Ingredients' },
    { id: 'steps', label: 'Steps' },
    { id: 'nutrition', label: 'Nutrition' },
  ];
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {tabs.map((x) => {
        const on = x.id === value;
        return (
          <PressableScale
            key={x.id}
            onPress={() => onChange(x.id)}
            haptic={on ? null : 'select'}
            accessibilityRole="tab"
            aria-selected={on}
            style={styles.tab}
            testID={`tab-${x.id}`}
          >
            <Text style={[styles.tabText, { color: on ? t.colors.label : t.colors.secondaryLabel }]}>{x.label}</Text>
            <View style={[styles.tabLine, { backgroundColor: on ? night.pink : 'transparent' }]} />
          </PressableScale>
        );
      })}
    </View>
  );
}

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
      <RoundButton icon="minus" label="Fewer servings" onPress={() => step(-1)} size={40} color={value <= min ? t.colors.tertiaryLabel : t.colors.label} />
      <Text style={[t.type.mono, styles.stepperText, { color: t.colors.label }]} testID="servings-label">
        {value} {value === 1 ? 'serving' : 'servings'}
      </Text>
      <RoundButton icon="plus" label="More servings" onPress={() => step(1)} size={40} color={value >= max ? t.colors.tertiaryLabel : t.colors.label} />
    </View>
  );
}

/** A link to where a non-imported recipe came from. */
function SourceLink({ url, onOpen }: { url: string; onOpen: () => void }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onOpen} accessibilityRole="link" accessibilityLabel={`Open original recipe at ${hostOf(url)}`} style={styles.source}>
      <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}>
        Original at <Text style={{ color: t.colors.label, fontFamily: fonts.interSemi }}>{hostOf(url)}</Text>
      </Text>
      <Icon name="chevronRight" size={13} color={t.colors.secondaryLabel} />
    </PressableScale>
  );
}

/** Per-serving nutrition: calories, then each macro with grams, its share and a bar. */
function Nutrition({ recipe, proteinGoal }: { recipe: Recipe; proteinGoal?: number }) {
  const t = useTheme();
  const { protein, carbs, fat } = recipe.nutrition;
  const [pP, pC, pF] = macroPercents(protein, carbs, fat);
  const rows = [
    { label: 'Protein', grams: protein, pct: pP, color: night.pink },
    { label: 'Carbs', grams: carbs, pct: pC, color: night.saffron },
    { label: 'Fat', grams: fat, pct: pF, color: night.green },
  ];
  return (
    <View style={{ paddingTop: 16, gap: 18 }} testID="tab-nutrition" accessible accessibilityLabel={`${recipe.calories} calories, ${protein} grams protein, ${carbs} grams carbs, ${fat} grams fat per serving`}>
      <Text style={[t.type.display, { color: t.colors.label }]}>
        {nb(recipe.calories, 'kcal')}
        <Text style={[t.type.body, { color: t.colors.secondaryLabel }]}> per serving</Text>
      </Text>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <MonoLabel color={r.color}>{r.label}</MonoLabel>
            <Text style={[t.type.mono, { color: t.colors.label }]}>
              {nb(r.grams, 'g')} · {r.pct}%
            </Text>
          </View>
          <Bar value={r.pct / 100} color={r.color} height={8} />
        </View>
      ))}
      {proteinGoal ? (
        <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>
          {Math.round((protein / proteinGoal) * 100)}% of your {nb(proteinGoal, 'g')} daily protein goal
        </Text>
      ) : null}
      {!!recipe.nutritionBreakdown?.length && (
        <View style={{ gap: 4 }} testID="nutrition-breakdown">
          <MonoLabel>Included in the kcal</MonoLabel>
          {recipe.nutritionBreakdown.map((b) => (
            <View key={b.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[t.type.footnote, { color: t.colors.label, flex: 1 }]}>{b.name}</Text>
              <Text style={[t.type.mono, { color: t.colors.label }]}>{nb(b.calories, 'kcal')}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={[t.type.caption1, { color: t.colors.tertiaryLabel }]}>{'Per serving, estimated from the ingredients. Not medical advice.'}</Text>
    </View>
  );
}

/** The ⋯ menu: save to a cookbook, edit, report and the like. */
function MoreMenu({ visible, onClose, top, rows }: { visible: boolean; onClose: () => void; top: number; rows: { label: string; icon: IconName; onPress: () => void; destructive?: boolean }[] }) {
  const t = useTheme();
  return (
    // Springs out of the ⋯ button's corner (top right) and back.
    <Popover visible={visible} onClose={onClose} style={[styles.menu, { top }]}>
        <View style={[styles.menuFace, { backgroundColor: t.night.card, borderColor: t.night.edge }]} accessibilityRole="menu">
          {rows.map((r, i) => (
            <PressableScale
              key={r.label}
              onPress={() => {
                onClose();
                r.onPress();
              }}
              accessibilityLabel={r.label}
              accessibilityRole="menuitem"
              scaleTo={0.98}
              style={[styles.menuRow, i > 0 && { borderTopWidth: 1, borderTopColor: t.colors.separator }]}
            >
              <Icon name={r.icon} size={18} color={r.destructive ? t.colors.destructive : night.pink} />
              <Text style={[t.type.body, { color: r.destructive ? t.colors.destructive : t.colors.label, flex: 1 }]}>{r.label}</Text>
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

function shareText(r: Recipe, servings: number, units: Units) {
  const ingredients = r.ingredients.map((i) => {
    const shown = amountFor(i, servings, r.servings, units);
    return `• ${shown.text} ${ingredientLabel(i.name, shown)}`.replace('•  ', '• ');
  });
  // Checked recipe text already gives °C and °F: left exactly as written.
  const steps = r.steps.map((s, i) => `${i + 1}. ${r.source === 'pantry-pop' ? s : convertStepText(s, units)}`);
  return [`${r.title} (serves ${servings})`, '', 'Ingredients', ...ingredients, '', 'Method', ...steps].join('\n');
}

const styles = StyleSheet.create({
  fewNote: { borderRadius: radii.thumbnail, borderCurve: 'continuous', padding: 14, marginBottom: 12 },
  sheet: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  heroTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  heroButton: { position: 'absolute', right: 20, bottom: 16 },
  body: { paddingHorizontal: 20, paddingTop: 16 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, alignSelf: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  estBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14, padding: 12, borderRadius: radii.thumbnail, borderCurve: 'continuous' },
  tabs: { flexDirection: 'row', gap: 24, marginTop: 22, borderBottomWidth: 1, borderBottomColor: night.divider },
  tab: { paddingTop: 6, minHeight: 44, justifyContent: 'space-between' },
  tabText: { ...typography.headline },
  tabLine: { height: 3, borderRadius: radii.chip, marginTop: 10, marginBottom: -1 },
  servingsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperText: { minWidth: 92, textAlign: 'center', ...typography.body },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 8 },
  amount: { minWidth: 48, maxWidth: 110, ...typography.body, textAlign: 'right' },
  homeTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: radii.chip },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  h2: { marginTop: 32, marginBottom: 12 },
  notes: { minHeight: 96, borderRadius: radii.input, padding: 16, textAlignVertical: 'top', borderCurve: 'continuous', borderWidth: 2, borderColor: night.edge, outlineStyle: 'none' } as never,
  controls: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1 },
  controlsRight: { flexDirection: 'row', gap: 10 },
  menu: { position: 'absolute', right: 16, width: 260, maxWidth: '90%' },
  menuFace: { borderRadius: radii.button, overflow: 'hidden', borderCurve: 'continuous', borderWidth: 2 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 54 },
  bottom: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 4, backgroundColor: night.bg },
  fade: { position: 'absolute', left: 0, right: 0, top: -44, height: 44 },
});

export default withProfiler('Recipe', RecipeScreen);
