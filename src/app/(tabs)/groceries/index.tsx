/**
 * Groceries. A green bar with "8 items" (then "3 of 8"), "+ Add an item", then the list by aisle (plain grey headers;
 * which aisle: the table in lib/aisles). Everything from one recipe? Its name shows once, at the top.
 * Ticked items move down into "Got it". Swipe right to tick, left to delete (with Undo).
 * Everything ticked: "All done. Time to cook.", what you covered, and one button to start tonight's dinner.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Share, StyleSheet, TextInput, View, type ViewInstance } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { ConfettiBurst } from '../../../components/ConfettiBurst';
import { useCelebrating } from '../../../components/Celebration';
import { Icon, type IconName } from '../../../components/Icon';
import { EmptyFox } from '../../../components/mascot/EmptyFox';
import { Bar, Card, CountUp, Divider, MonoLabel, Tag, TextButton } from '../../../components/night';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import type { GroceryItem } from '../../../data/mock';
import { SHOP_AISLES, shopAisle } from '../../../lib/aisles';
import { splitItems } from '../../../lib/groceries';
import { haptics } from '../../../lib/haptics';
import { showAmount } from '../../../lib/scale';
import { playSound } from '../../../lib/sounds';
import { useTonightPick } from '../../../lib/tonightPick';
import { EASE_OUT, enter, leave, listLayout, reducedFade, rowDownOut, rowIn, rowLeftOut } from '../../../motion';
import { useStore } from '../../../state/store';
import { card as cardLook, night, useTheme, radii } from '../../../theme';
import { PressableScale } from '../../../components/ui/PressableScale';
import { Button } from '../../../components/ui/Button';
import { CheckRow } from '../../../components/ui/Checkbox';
import { shortName } from '../../../lib/text';

/** "pizza" for a pizza, "curry" for a curry…, else "dinner". */
function dishWord(title: string | undefined) {
  if (!title) return 'dinner';
  const m = title.toLowerCase().match(/pizza|pasta|curry|tacos?|burger|noodles|rice|salad|soup|stew|wraps?|bowls?/);
  return m ? m[0] : 'dinner';
}

export default function GroceriesScreen() {
  const t = useTheme();
  const toast = useToast();
  const reduceMotion = useReducedMotion();
  const { groceries, toggleGrocery, removeGrocery, clearCompleted, undoGroceries, units, getRecipe } = useStore();
  const { tonight } = useTonightPick();
  // The last item ticked: a small confetti burst from that row's check.
  const [party, setParty] = useState<{ n: number; x: number; y: number } | null>(null);
  const [showBought, setShowBought] = useState(false);
  // The row being deleted, and the whole list being cleared: how their rows leave.
  const [leaving, setLeaving] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  // One celebration, not two: when finishing the list brings a full-screen one (a new badge), that's
  // the celebration, and the list then shows as finished (no "All done" card after it).
  const celebrating = useCelebrating();
  const [quietDone, setQuietDone] = useState(false);

  const total = groceries.length;
  const done = groceries.filter((g) => g.checked).length;
  const left = total - done;
  const allDone = total > 0 && left === 0;
  const groups = useMemo(() => SHOP_AISLES.map((aisle) => ({ aisle, items: groceries.filter((g) => shopAisle(g.name, g.aisle) === aisle) })).filter((g) => g.items.length), [groceries]);
  // The dinners this list covers (each recipe once).
  const dinners = useMemo(() => new Set(groceries.flatMap((g) => g.recipeIds).filter((id) => getRecipe(id))).size, [groceries, getRecipe]);
  // The whole list is for one recipe: its name shows once at the top, not under every item.
  const sources = useMemo(() => [...new Set(groceries.flatMap((g) => g.recipeIds))], [groceries]);
  const onlyRecipe = sources.length === 1 ? getRecipe(sources[0])?.title : undefined;
  const word = dishWord(tonight?.recipe.title);
  if (!allDone && quietDone) setQuietDone(false);
  if (allDone && celebrating && !quietDone) setQuietDone(true);

  const shareList = useCallback(async () => {
    const lines = groups.flatMap(({ aisle, items: all }) => {
      const items = all.filter((g) => !g.checked);
      return items.length ? [aisle as string, ...items.map((g) => `• ${g.name} (${showAmount(g.quantity, g.unit, g.name, units, g.aisle).text})`), ''] : [];
    });
    if (!lines.length) return toast({ message: 'Nothing left to share.', tone: 'info' });
    try {
      await Share.share({ title: 'Grocery list', message: ['Grocery list', '', ...lines].join('\n').trim() });
    } catch {
      toast({ message: 'Sharing isn’t available here', tone: 'warning' });
    }
  }, [groups, toast, units]);

  // `quiet`: the row already ticked and played the sound itself (a tap); a swipe hasn't.
  const toggle = (item: GroceryItem, quiet = false, from?: { x: number; y: number }) => {
    toggleGrocery(item.key);
    if (item.checked) return;
    if (!quiet) playSound('tick');
    // The last one: a confetti burst from its row, a chime and a success buzz.
    if (left === 1) {
      haptics.success();
      playSound('celebrate');
      setParty((p) => ({ n: (p?.n ?? 0) + 1, x: from?.x ?? 40, y: from?.y ?? 200 }));
    }
  };
  const remove = (item: GroceryItem) => {
    haptics.warning();
    // It leaves to the left (like the swipe); a ticked one goes down instead, so the row is told first.
    setLeaving(item.key);
    requestAnimationFrame(() => removeGrocery(item.key));
    toast({ message: `Removed ${shortName(item.name, 14)}`, icon: 'trash', tone: 'info', action: { label: 'Undo', onPress: () => (setLeaving(null), undoGroceries()) } });
  };
  const clearDone = () => {
    // Rows you can see sweep out to the left one after another, then the list is empty.
    const shownRows = showBought || quietDone ? groceries.filter((g) => g.checked).length : 0;
    if (!shownRows || clearing) return clearNow();
    haptics.warning();
    setClearing(true);
    setTimeout(clearNow, SWEEP_MS + Math.min(shownRows - 1, SWEEP_ROWS) * 30);
  };
  const clearNow = () => {
    const n = clearCompleted();
    setClearing(false);
    setShowBought(false);
    toast({ message: `${n} ${n === 1 ? 'item' : 'items'} cleared`, icon: 'trash', tone: 'info', action: { label: 'Undo', onPress: undoGroceries } });
  };

  const row = (item: GroceryItem, i: number) => (
    <Animated.View key={item.key} entering={item.checked ? rowIn(reduceMotion) : enter(0, reduceMotion)} exiting={clearing ? undefined : leaving === item.key ? rowLeftOut(reduceMotion) : rowDownOut(reduceMotion)} layout={listLayout(reduceMotion)}>
      <SweepOut on={clearing} index={i}>
        <Divider />
        <GroceryRow item={item} hideRecipe={!!onlyRecipe} onToggle={(quiet, from) => toggle(item, quiet, from)} onDelete={() => remove(item)} />
      </SweepOut>
    </Animated.View>
  );
  // Aisles show what's left to buy; ticked items move down into "Got it".
  const toBuy = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.checked) })).filter((g) => g.items.length);
  const gotIt = groceries.filter((g) => g.checked);
  const gotItSection = gotIt.length ? (
    <Animated.View key="got-it" layout={listLayout(reduceMotion)} style={{ marginTop: 28 }} testID="got-it">
      <View style={styles.aisleHead}>
        <MonoLabel style={{ flex: 1 }}>
          Got it
        </MonoLabel>
        <MonoLabel>{`${gotIt.length}`}</MonoLabel>
      </View>
      {gotIt.map(row)}
    </Animated.View>
  ) : null;

  const list = toBuy.map((g, gi) => {
    return (
      <Animated.View key={g.aisle} entering={enter(gi, reduceMotion)} exiting={leave(reduceMotion)} layout={listLayout(reduceMotion)} style={{ marginTop: 24 }}>
        <View style={styles.aisleHead}>
          <MonoLabel style={{ flex: 1 }}>{g.aisle}</MonoLabel>
        </View>
        {/* A removed row fades out while the rows below slide up into its place (no jumps). */}
        {g.items.map(row)}
      </Animated.View>
    );
  });

  return (
    <View style={{ flex: 1 }}>
      <TabScreen title="Groceries" scrollToTopTab="groceries" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        {total > 0 && (
          <View style={styles.progress} accessible accessibilityLabel={allDone ? `All ${total} items bought` : `${done} of ${total} bought, ${left} left`}>
            <Bar value={done / total} color={night.green} height={7} style={{ flex: 1 }} />
            <View testID="grocery-progress">
              {/* "8 items"; once you start ticking, "3 of 8" (the count rolls). */}
              <CountUp to={done} format={(n) => (n === 0 ? `${total} ${total === 1 ? 'item' : 'items'}` : `${n} of ${total}`)} style={[t.type.subhead, { color: t.colors.secondaryLabel }]} />
            </View>
          </View>
        )}
        {onlyRecipe && (
          <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, marginTop: 10 }]} numberOfLines={1} testID="grocery-recipe">
            {`For ${onlyRecipe}`}
          </Text>
        )}

        {allDone && quietDone ? (
          <Animated.View entering={enter(0, reduceMotion)} testID="list-finished">
            {tonight && <Button label={`Start tonight’s ${word}`} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} style={{ marginTop: 18 }} testID="start-tonight" />}
            {gotItSection}
            <TextButton label="Clear the list" color={t.colors.destructive} onPress={clearDone} style={{ marginTop: 18 }} />
          </Animated.View>
        ) : allDone ? (
          <Animated.View entering={enter(0, reduceMotion)} testID="list-done">
            <View style={{ marginTop: 18 }}>
              <Card bordered style={styles.doneCard}>
                <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center' }]}>All done. Time to cook.</Text>
                <View style={styles.doneChips}>
                  <Tag label={`${total} ${total === 1 ? 'item' : 'items'}`} accent="green" />
                  {dinners > 0 && <Tag label={`${dinners} ${dinners === 1 ? 'dinner' : 'dinners'} covered`} accent="sky" />}
                </View>
              </Card>
            </View>
            {tonight && <Button label={`Start tonight’s ${word}`} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} style={{ marginTop: 18 }} testID="start-tonight" />}
            <TextButton label={showBought ? 'Hide bought items' : `Show ${total} bought items`} onPress={() => setShowBought((v) => !v)} style={{ marginTop: 10 }} />
            {showBought && (
              <Animated.View entering={FadeIn.duration(180)}>
                {gotItSection}
                <TextButton label="Clear the list" color={t.colors.destructive} onPress={clearDone} style={{ marginTop: 18 }} />
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <>
            <AddItemField />
            {total === 0 ? (
              <Animated.View entering={enter(0, reduceMotion)} style={styles.empty} testID="list-empty">
                <EmptyFox />
                <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center', marginTop: 16 }]}>Nothing to buy yet.</Text>
                <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 6 }]}>Add an item above, or let tonight’s dinner write the list.</Text>
                {tonight && (
                  <Button
                    label="Add tonight’s ingredients"
                    onPress={() => router.push({ pathname: '/add-to-list', params: { recipe: tonight.recipe.id, servings: String(tonight.recipe.servings) } })}
                    style={{ alignSelf: 'stretch', marginTop: 20 }}
                    testID="list-empty-tonight"
                  />
                )}
              </Animated.View>
            ) : (
              <>
                {list}
                {gotItSection}
                <View style={styles.footer}>
                  {done > 0 && <TextButton label="Clear bought" onPress={clearDone} />}
                  <TextButton label="Share list" onPress={() => void shareList()} />
                </View>
                <Text style={[t.type.footnote, { color: t.colors.tertiaryLabel, textAlign: 'center' }]}>Swipe right to tick an item, left to delete it.</Text>
              </>
            )}
          </>
        )}
      </TabScreen>
      {party && allDone && <ConfettiBurst key={party.n} count={28} from={party} />}
    </View>
  );
}

/** "+ Add an item": return adds it (commas add several). Empty, it offers "Paste a list". */
function AddItemField() {
  const t = useTheme();
  const { addCustomItem } = useStore();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const add = () => {
    const items = splitItems(text);
    if (!items.length) return;
    items.forEach((n) => addCustomItem(n));
    haptics.select();
    setText('');
  };
  return (
    <View style={[styles.addField, { borderColor: focused ? night.lilacLine : 'transparent' }]}>
      <Icon name="plus" size={22} color={t.colors.label} />
      <TextInput
        maxFontSizeMultiplier={1.3}
        value={text}
        onChangeText={setText}
        placeholder="Add an item"
        placeholderTextColor={t.colors.secondaryLabel}
        style={[t.type.input, styles.addInput, { color: t.colors.label }]}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={add}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Add an item"
        testID="add-item-input"
      />
      {text.trim().length > 0 ? (
        <TextButton label="Add" onPress={add} color={night.lilac} style={styles.fieldButton} />
      ) : focused ? (
        <TextButton label="Paste a list" onPress={() => router.push('/add-items')} style={styles.fieldButton} />
      ) : null}
    </View>
  );
}

function GroceryRow({ item, hideRecipe, onToggle, onDelete }: { item: GroceryItem; /** The whole list is for one recipe (named at the top). */ hideRecipe: boolean; onToggle: (quiet?: boolean, from?: { x: number; y: number }) => void; onDelete: () => void }) {
  const { getRecipe, units } = useStore();
  const names = item.recipeIds.map((id) => getRecipe(id)?.title).filter((n): n is string => !!n);
  const combined = item.recipeIds.length > 1 && item.quantity > 0;
  // Ticking: the circle fills and the row dims right away (selection haptic); 600 ms later the
  // item is ticked in the list and slides down into "Got it". Unticking is immediate. "ticking" is
  // reset on every change (a row unticked later must not still look ticked).
  const [ticking, setTicking] = useState(false);
  const shown = item.checked || ticking;
  const tickTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(tickTimer.current), []);
  const swiping = useRef(false);
  const swipeable = useRef<SwipeableMethods>(null);
  const check = useRef<ViewInstance>(null);
  const toggleNow = () => {
    clearTimeout(tickTimer.current);
    setTicking(false);
    onToggle();
  };
  const tick = () => {
    if (swiping.current || ticking) return;
    haptics.select();
    if (item.checked) return toggleNow();
    setTicking(true);
    playSound('tick');
    tickTimer.current = setTimeout(() => {
      // Where the check is, for the last item's confetti.
      const done = (from?: { x: number; y: number }) => {
        onToggle(true, from);
        setTicking(false);
      };
      if (check.current) check.current.measureInWindow((x, y, w, h) => done({ x: x + w / 2, y: y + h / 2 }));
      else done();
    }, 600);
  };
  const amount = showAmount(item.quantity, item.unit, item.name, units, item.aisle).text;
  const sub = hideRecipe ? undefined : names.length > 1 ? `${names.length} recipes` : names[0];
  return (
    <ReanimatedSwipeable
      ref={swipeable}
      friction={1.6}
      leftThreshold={72}
      rightThreshold={72}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => (swiping.current = true)}
      onSwipeableCloseStartDrag={() => (swiping.current = true)}
      onSwipeableWillOpen={() => haptics.select()}
      onSwipeableOpen={(direction) => {
        setTimeout(() => (swiping.current = false), 250);
        // Tick (the row stays, so it slides back); delete (the row goes, so no close).
        if (direction === 'right') {
          toggleNow();
          swipeable.current?.close();
        } else onDelete();
      }}
      onSwipeableClose={() => setTimeout(() => (swiping.current = false), 250)}
      renderLeftActions={(progress) => <SwipeAction progress={progress} side="left" color={night.green} icon={item.checked ? 'close' : 'check'} label={item.checked ? `Untick ${item.name}` : `Tick ${item.name}`} onPress={toggleNow} />}
      renderRightActions={(progress) => <SwipeAction progress={progress} side="right" color={night.pink} icon="trash" label={`Delete ${item.name}`} onPress={onDelete} />}
    >
      <CheckRow
        checked={shown}
        onPress={tick}
        haptic={null}
        title={item.name}
        detail={sub ?? undefined}
        right={amount}
        checkRef={check}
        accessibilityLabel={`${item.name}, ${amount}${combined ? ' total' : ''}${sub ? `, for ${names.length > 1 ? names.join(', ') : sub}` : ''}`}
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
        style={{ backgroundColor: night.bg }}
        testID={`grocery-${item.key}`}
      />
    </ReanimatedSwipeable>
  );
}

const SWEEP_MS = 220;
/** Later rows leave together, so a long list never takes long to clear. */
const SWEEP_ROWS = 10;

/** Clearing the list: this row fades out to the left, 30 ms after the one above it. Reduce Motion: a fade. */
function SweepOut({ on, index, children }: { on: boolean; index: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(on ? (reduce ? withTiming(1, reducedFade) : withDelay(Math.min(index, SWEEP_ROWS) * 30, withTiming(1, { duration: SWEEP_MS, easing: EASE_OUT }))) : 0);
  }, [on, index, reduce, v]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - v.get(), transform: [{ translateX: reduce ? 0 : -60 * v.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The colored panel under a swiped row: green with a check (tick), pink with a bin (delete). */

function SwipeAction({ progress, side, color, icon, label, onPress }: { progress: SharedValue<number>; side: 'left' | 'right'; color: string; icon: IconName; label: string; onPress: () => void }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.get() > 0.01 ? 1 : 0 }));
  return (
    <Animated.View style={[styles.swipeAction, { backgroundColor: color, alignItems: side === 'left' ? 'flex-start' : 'flex-end' }, style]}>
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.swipeTap}>
        <Icon name={icon} size={22} color={night.onBright} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -6 },
  addField: { ...cardLook, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 18, paddingRight: 6, borderRadius: radii.input, borderWidth: 2, borderCurve: 'continuous', marginTop: 14 },
  addInput: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 10, outlineStyle: 'none' } as never,
  fieldButton: { paddingHorizontal: 10 },
  aisleHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 18 },
  empty: { alignItems: 'center', paddingTop: 36, paddingHorizontal: 8 },
  doneCard: { paddingTop: 28, paddingBottom: 22, alignItems: 'stretch' },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  swipeAction: { width: 96, height: '100%', justifyContent: 'center' },
  swipeTap: { width: 80, height: '100%', alignItems: 'center', justifyContent: 'center' },
});

