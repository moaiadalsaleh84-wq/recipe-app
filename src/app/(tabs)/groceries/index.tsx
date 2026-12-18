/**
 * Groceries. A green bar with "8 items" (then "3 of 8"), "+ Add an item", then the list by aisle (caption headers;
 * which aisle: the table in lib/aisles). Each item says which recipe it's for; everything from one recipe? Its name shows
 * once, at the top. Ticked items move down into "In the cart", folded at the bottom. Swipe right to tick, left to delete.
 * Everything ticked: "All done. Time to cook.", what you covered, and one button to start tonight's dinner.
 */
import { router, useIsFocused } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Share, StyleSheet, TextInput, View, type ViewInstance } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useAnimatedReaction, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ConfettiBurst } from '../../../components/ConfettiBurst';
import { useCelebrating } from '../../../components/Celebration';
import { Icon, type IconName } from '../../../components/Icon';
import { Chip, EmptyState } from '../../../components/ui';
import { Bar, Divider, MonoLabel, SwapNumber, TextButton } from '../../../components/night';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import type { GroceryItem } from '../../../data/mock';
import { SHOP_AISLES, shopAisle } from '../../../lib/aisles';
import { splitItems } from '../../../lib/groceries';
import { haptics } from '../../../lib/haptics';
import { showAmount } from '../../../lib/scale';
import { pushOnce } from '../../../lib/pushOnce';
import { playSound } from '../../../lib/sounds';
import { useTonightPick } from '../../../lib/tonightPick';
import { EASE_OUT, enter, leave, reducedFade, rowDownOut, rowIn, rowsClose, rowShut, springs } from '../../../motion';
import { useStore } from '../../../state/store';
import { box, radii, roles, useTheme } from '../../../theme';
import { Button } from '../../../components/ui/Button';
import { CheckRow } from '../../../components/ui/Checkbox';
import { FoodIcon } from '../../../components/FoodIcon';
import { PressableScale } from '../../../components/ui/PressableScale';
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
  const { groceries, toggleGrocery, removeGrocery, clearCompleted, units, getRecipe } = useStore();
  const { tonight } = useTonightPick();
  // The last item ticked: a small confetti burst from that row's check.
  const [party, setParty] = useState<{ n: number; x: number; y: number } | null>(null);
  const [showBought, setShowBought] = useState(false);
  // The row that was swiped away (it closes like a shutter), and the whole list being cleared: how their rows leave.
  const [leaving, setLeaving] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  // One celebration, not two: when finishing the list brings a full-screen one (a new badge), that's
  // the celebration, and the list then shows as finished (no "All done" card after it).
  const celebrating = useCelebrating();
  const [quietDone, setQuietDone] = useState(false);
  // Items added while this tab is hidden (from a sheet, or from Plan) just appear: on the iPhone a hidden screen's entering
  // animations never run, which left the new rows invisible. Animations only once the tab has been on screen a moment.
  const focused = useIsFocused();
  const [onScreen, setOnScreen] = useState(focused);
  if (!focused && onScreen) setOnScreen(false);
  useEffect(() => {
    if (!focused) return;
    const id = setTimeout(() => setOnScreen(true), 400);
    return () => clearTimeout(id);
  }, [focused]);
  const anim = <T,>(a: T) => (onScreen ? a : undefined);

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
    // The last one has its own celebration instead.
    if (item.checked || left > 1) toast({ message: `${item.checked ? 'Back on the list:' : 'Got'} ${shortName(item.name, 18)}`, icon: item.checked ? 'cart' : 'check', tone: 'info' });
    if (item.checked) return;
    if (!quiet) playSound('tick');
    // The last one: a confetti burst from its row, a chime and a success buzz.
    if (left === 1) {
      haptics.success();
      playSound('celebrate');
      setParty((p) => ({ n: (p?.n ?? 0) + 1, x: from?.x ?? 40, y: from?.y ?? 200 }));
    }
  };
  // The row has slid off: what's left is its colored bar, which closes while the rows below move up.
  // (The row has to know before it goes, so the change comes a frame later.)
  const swipedAway = (item: GroceryItem, change: () => void) => {
    setLeaving(item.key);
    requestAnimationFrame(change);
  };
  const remove = (item: GroceryItem) => {
    haptics.warning();
    swipedAway(item, () => removeGrocery(item.key));
    toast({ message: `Removed ${shortName(item.name, 14)}`, icon: 'trash', tone: 'info' });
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
    toast({ message: `${n} ${n === 1 ? 'item' : 'items'} cleared`, icon: 'trash', tone: 'info' });
  };

  // The rows' actions never change, so a tick redraws its own row and not the whole list.
  const latest = useRef<RowActions>(null);
  useEffect(() => {
    latest.current = { toggle, swipeTick: (item) => swipedAway(item, () => toggle(item)), remove };
  });
  const [act] = useState<RowActions>(() => ({
    toggle: (...a) => latest.current?.toggle(...a),
    swipeTick: (item) => latest.current?.swipeTick(item),
    remove: (item) => latest.current?.remove(item),
  }));
  const row = (item: GroceryItem, i: number) => (
    <Animated.View key={item.key} entering={anim(item.checked ? rowIn(reduceMotion) : enter(0, reduceMotion))} exiting={clearing || !onScreen ? undefined : leaving === item.key ? rowShut(reduceMotion) : rowDownOut(reduceMotion)} layout={anim(rowsClose(reduceMotion))} style={styles.rowClip}>
      <SweepOut on={clearing} index={i}>
        {i > 0 && <Divider />}
        <GroceryRow item={item} hideRecipe={!!onlyRecipe} act={act} />
      </SweepOut>
    </Animated.View>
  );
  // Aisles show what's left to buy; ticked items move down into "In the cart", folded until you open it.
  const toBuy = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.checked) })).filter((g) => g.items.length);
  const gotIt = groceries.filter((g) => g.checked);
  const [cartOpen, setCartOpen] = useState(false);
  const cartSection = (open: boolean) =>
    gotIt.length ? (
      <Animated.View key="got-it" layout={anim(rowsClose(reduceMotion))} style={{ marginTop: 32 }} testID="got-it">
        <PressableScale onPress={() => setCartOpen((o) => !o)} haptic="select" accessibilityRole="button" aria-expanded={open} accessibilityLabel={`In the cart, ${gotIt.length} ${gotIt.length === 1 ? 'item' : 'items'}`} style={styles.cartHead} testID="cart-toggle">
          <MonoLabel caps style={{ flex: 1 }}>
            In the cart
          </MonoLabel>
          <MonoLabel>{`${gotIt.length}`}</MonoLabel>
          <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
            <Icon name="chevronRight" size={14} color={t.c.ink2} />
          </View>
        </PressableScale>
        {open && gotIt.map(row)}
      </Animated.View>
    ) : null;
  const gotItSection = cartSection(cartOpen);

  const list = toBuy.map((g, gi) => {
    return (
      <Animated.View key={g.aisle} entering={anim(enter(gi, reduceMotion))} exiting={anim(leave(reduceMotion))} layout={anim(rowsClose(reduceMotion))} style={{ marginTop: 32 }}>
        <View style={styles.aisleHead}>
          <MonoLabel caps style={{ flex: 1 }}>{g.aisle}</MonoLabel>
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
            <Bar value={done / total} color={roles.success} height={7} style={{ flex: 1 }} />
            <View testID="grocery-progress">
              {/* "8 items"; once you start ticking, "3 of 8" (the count fades over). */}
              <SwapNumber style={[t.type.callout, { color: t.c.ink2 }]}>{done === 0 ? `${total} ${total === 1 ? 'item' : 'items'}` : `${done} of ${total}`}</SwapNumber>
            </View>
          </View>
        )}
        {onlyRecipe && (
          <Text style={[t.type.callout, { color: t.c.ink2, marginTop: 12 }]} numberOfLines={1} testID="grocery-recipe">
            {`For ${onlyRecipe}`}
          </Text>
        )}

        {allDone && quietDone ? (
          <Animated.View entering={anim(enter(0, reduceMotion))} testID="list-finished">
            {tonight && <Button label={`Start tonight’s ${word}`} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} style={{ marginTop: 20 }} testID="start-tonight" />}
            {cartSection(true)}
            <TextButton label="Clear the list" color={t.c.danger} onPress={clearDone} style={{ marginTop: 20 }} />
          </Animated.View>
        ) : allDone ? (
          <Animated.View entering={anim(enter(0, reduceMotion))} testID="list-done">
            <View style={{ marginTop: 20 }}>
              <View style={styles.doneCard}>
                <Text style={[t.type.title1, { color: t.c.ink, textAlign: 'center' }]}>All done. Time to cook.</Text>
                <View style={styles.doneChips}>
                  <Chip label={`${total} ${total === 1 ? 'item' : 'items'}`} />
                  {dinners > 0 && <Chip label={`${dinners} ${dinners === 1 ? 'dinner' : 'dinners'} covered`} />}
                </View>
              </View>
            </View>
            {tonight && <Button label={`Start tonight’s ${word}`} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} style={{ marginTop: 20 }} testID="start-tonight" />}
            <TextButton label={showBought ? 'Hide bought items' : `Show ${total} bought items`} onPress={() => setShowBought((v) => !v)} style={{ marginTop: 12 }} />
            {showBought && (
              <Animated.View entering={FadeIn.duration(180)}>
                {cartSection(true)}
                <TextButton label="Clear the list" color={t.c.danger} onPress={clearDone} style={{ marginTop: 20 }} />
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <>
            <AddItemField />
            {total === 0 ? (
              <Animated.View entering={anim(enter(0, reduceMotion))} testID="list-empty">
                <EmptyState
                  fox
                  title="Nothing to buy yet."
                  action={tonight ? { label: 'Add tonight’s ingredients', primary: true, onPress: () => pushOnce({ pathname: '/add-to-list', params: { recipe: tonight.recipe.id, servings: String(tonight.recipe.servings) } }), testID: 'list-empty-tonight' } : undefined}
                />
              </Animated.View>
            ) : (
              <>
                {list}
                {gotItSection}
                <View style={styles.footer}>
                  {done > 0 && <TextButton label="Clear bought" onPress={clearDone} />}
                  <TextButton label="Share list" onPress={() => void shareList()} />
                </View>
                <Text style={[t.type.footnote, { color: t.c.ink3, textAlign: 'center' }]}>Swipe right to tick an item, left to delete it.</Text>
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
    <View style={[styles.addField, { borderColor: focused ? roles.ink3 : roles.hairline }]}>
      <Icon name="plus" size={22} color={t.c.ink} />
      <TextInput
        maxFontSizeMultiplier={1.3}
        value={text}
        onChangeText={setText}
        placeholder="Add an item"
        placeholderTextColor={t.c.ink2}
        style={[t.type.input, styles.addInput, { color: t.c.ink }]}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={add}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Add an item"
        testID="add-item-input"
      />
      {text.trim().length > 0 ? (
        <TextButton label="Add" onPress={add} color={roles.ink} style={styles.fieldButton} />
      ) : focused ? (
        <TextButton label="Paste a list" onPress={() => router.push('/add-items')} style={styles.fieldButton} />
      ) : null}
    </View>
  );
}

type RowActions = {
  toggle: (item: GroceryItem, quiet?: boolean, from?: { x: number; y: number }) => void;
  /** Swiped all the way right. */
  swipeTick: (item: GroceryItem) => void;
  remove: (item: GroceryItem) => void;
};
const GroceryRow = memo(function GroceryRow({ item, hideRecipe, act }: { item: GroceryItem; /** The whole list is for one recipe (named at the top). */ hideRecipe: boolean; act: RowActions }) {
  const onToggle = (quiet?: boolean, from?: { x: number; y: number }) => act.toggle(item, quiet, from);
  const onSwipeTick = () => act.swipeTick(item);
  const onDelete = () => act.remove(item);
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
  const check = useRef<ViewInstance>(null);
  const toggleNow = () => {
    clearTimeout(tickTimer.current);
    setTicking(false);
    onToggle();
  };
  const tick = () => {
    if (swiping.current || ticking) return;
    haptics.tap();
    if (item.checked) return toggleNow();
    setTicking(true);
    playSound('tick');
    lastTick.at = Date.now();
    const move = () => {
      // Ticking several in a row: they all wait for the last one, then move down together.
      const wait = lastTick.at + TICK_REST - Date.now();
      if (wait > 0) {
        tickTimer.current = setTimeout(move, wait);
        return;
      }
      // Where the check is, for the last item's confetti.
      const done = (from?: { x: number; y: number }) => {
        onToggle(true, from);
        setTicking(false);
      };
      if (check.current) check.current.measureInWindow((x, y, w, h) => done({ x: x + w / 2, y: y + h / 2 }));
      else done();
    };
    tickTimer.current = setTimeout(move, TICK_REST);
  };
  const amount = showAmount(item.quantity, item.unit, item.name, units, item.aisle).text;
  const sub = hideRecipe ? undefined : names.length > 1 ? `${names.length} recipes` : names[0];
  return (
    <ReanimatedSwipeable
      friction={1}
      leftThreshold={COMMIT}
      rightThreshold={COMMIT}
      // Solid behind the row, so the color never shines through while it's pressed.
      childrenContainerStyle={styles.rowBack}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => (swiping.current = true)}
      onSwipeableCloseStartDrag={() => (swiping.current = true)}
      onSwipeableOpen={(direction) => {
        setTimeout(() => (swiping.current = false), 250);
        if (direction === 'right') {
          clearTimeout(tickTimer.current);
          setTicking(false);
          onSwipeTick();
        } else onDelete();
      }}
      onSwipeableClose={() => setTimeout(() => (swiping.current = false), 250)}
      renderLeftActions={(_, moved) => <SwipeAction moved={moved} side="left" color={roles.success} icon={item.checked ? 'close' : 'check'} />}
      renderRightActions={(_, moved) => <SwipeAction moved={moved} side="right" color={roles.danger} icon="trash" />}
    >
      <CheckRow
        checked={shown}
        onPress={tick}
        haptic={null}
        title={item.name}
        leading={<FoodIcon name={item.name} aisle={item.aisle} />}
        detail={sub ?? undefined}
        right={amount}
        checkRef={check}
        accessibilityLabel={`${item.name}, ${amount}${combined ? ' total' : ''}${sub ? `, for ${names.length > 1 ? names.join(', ') : sub}` : ''}`}
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
        style={{ backgroundColor: roles.bg }}
        testID={`grocery-${item.key}`}
      />
    </ReanimatedSwipeable>
  );
});

/** A ticked item rests this long before it moves down into "Got it". */
const TICK_REST = 600;
const lastTick = { at: 0 };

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

/** How far you swipe before letting go ticks or deletes the row; less, and it slides back. */
const COMMIT = 110;

/**
 * What's under a swiped row, like iOS Mail: the full row in color with a white icon that grows as you
 * swipe. Past the point of no return it pops a little, with a buzz.
 */
function SwipeAction({ moved, side, color, icon }: { moved: SharedValue<number>; side: 'left' | 'right'; color: string; icon: IconName }) {
  const reduce = useReducedMotion();
  const dir = side === 'left' ? 1 : -1;
  const ready = useSharedValue(0);
  useAnimatedReaction(
    () => moved.get() * dir >= COMMIT,
    (now, before) => {
      if (before === null || now === before) return;
      ready.set(withSpring(now ? 1 : 0, springs.snappy));
      if (now) scheduleOnRN(haptics.select);
    },
  );
  // Only this side's color shows while the row moves its way.
  const panel = useAnimatedStyle(() => ({ opacity: moved.get() * dir > 0 ? 1 : 0 }));
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : Math.min(1, 0.4 + (0.6 * Math.max(0, moved.get() * dir)) / COMMIT) + 0.2 * ready.get() }] }));
  return (
    <Animated.View style={[styles.swipeAction, { backgroundColor: color, alignItems: side === 'left' ? 'flex-start' : 'flex-end' }, panel]}>
      <Animated.View style={grow}>
        <Icon name={icon} size={22} color={roles.onBrand} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -8 },
  addField: { ...box, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 20, paddingRight: 8, borderRadius: radii.input, borderWidth: 1, borderCurve: 'continuous', marginTop: 16 },
  addInput: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 12, outlineStyle: 'none' } as never,
  fieldButton: { paddingHorizontal: 12 },
  aisleHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  cartHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 20 },
  doneCard: { paddingTop: 32, paddingBottom: 24, alignItems: 'stretch' },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 20 },
  // A row closing after a swipe clips what's inside it.
  rowBack: { backgroundColor: roles.bg },
  rowClip: { overflow: 'hidden' },
  swipeAction: { width: '100%', height: '100%', justifyContent: 'center', paddingHorizontal: 32 },
});

