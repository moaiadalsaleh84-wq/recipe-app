/**
 * The List (design 19): what's in the basket and for how many dinners, "Add an item", then the list by aisle. Each item
 * says which recipe it's for. A ticked item is struck through and moves to the end of its aisle. Swipe right to tick,
 * left to delete. Everything ticked: "All done. Time to cook.", what you covered, and tonight's dinner.
 */
import { markOf } from '../../../lib/photoMark';
import { router, useIsFocused } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, TextInput, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useAnimatedReaction, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ConfettiBurst } from '../../../components/ConfettiBurst';
import { Icon, type IconName } from '../../../components/Icon';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/ui/Toast';
import type { GroceryItem } from '../../../data/mock';
import { SHOP_AISLES, shopAisle } from '../../../lib/aisles';
import { splitItems } from '../../../lib/groceries';
import { haptics } from '../../../lib/haptics';
import { showAmount } from '../../../lib/scale';
import { pushOnce } from '../../../lib/pushOnce';
import { playSound, preloadSounds } from '../../../lib/sounds';
import { useTonightPick } from '../../../lib/tonightPick';
import { EASE_OUT, enter, leave, reducedFade, rowDownOut, rowIn, rowsClose, rowShut, springs } from '../../../motion';
import { useStore } from '../../../state/store';
import { shortName } from '../../../lib/text';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Plate, Tick } from '../../../components/brio';
import { recipePhotos } from '../../../data/recipePhotos';
import { onTabReselect, useTabBarSpace } from '../../../navigation/tabs';
import { color, type } from '../../../theme/brio';

/** The button's words: the real dish name when it is short, else "tonight's dinner" (never a guessed word). */
function startLabel(title: string | undefined) {
  const t = title?.trim();
  return t && t.length <= 24 ? `Start ${t}` : 'Start tonight’s dinner';
}

export default function GroceriesScreen() {
  useEffect(() => preloadSounds(), []);
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const scroller = useRef<ScrollViewInstance>(null);
  useEffect(() => onTabReselect((tab) => tab === 'groceries' && scroller.current?.scrollTo({ y: 0, animated: true })), []);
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
  const startWords = startLabel(tonight?.recipe.title);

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
    const shownRows = !allDone || showBought ? groceries.filter((g) => g.checked).length : 0;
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
    latest.current = { toggle, swipeTick: (item) => toggle(item), remove };
  });
  const [act] = useState<RowActions>(() => ({
    toggle: (...a) => latest.current?.toggle(...a),
    swipeTick: (item) => latest.current?.swipeTick(item),
    remove: (item) => latest.current?.remove(item),
  }));
  const row = (item: GroceryItem, i: number) => (
    <Animated.View key={item.key} entering={anim(item.checked ? rowIn(reduceMotion) : enter(0, reduceMotion))} exiting={clearing || !onScreen ? undefined : leaving === item.key ? rowShut(reduceMotion) : rowDownOut(reduceMotion)} layout={anim(rowsClose(reduceMotion))} style={styles.rowClip}>
      <SweepOut on={clearing && item.checked} index={i}>
        <GroceryRow item={item} act={act} />
      </SweepOut>
    </Animated.View>
  );
  const list = groups.map((g, gi) => {
    const open = g.items.filter((i) => !i.checked);
    return (
      <Animated.View key={g.aisle} entering={anim(enter(gi, reduceMotion))} exiting={anim(leave(reduceMotion))} layout={anim(rowsClose(reduceMotion))} style={styles.aisle}>
        <View style={styles.aisleHead}>
          <Text style={[type.m, { flex: 1 }]} accessibilityRole="header">
            {g.aisle}
          </Text>
          {open.length > 0 && <Text style={[type.footnote, styles.mute]}>{`${open.length} left`}</Text>}
        </View>
        {/* Ticked ones sink to the end of their aisle; the rows move, nothing jumps. */}
        {[...open, ...g.items.filter((i) => i.checked)].map(row)}
      </Animated.View>
    );
  });
  const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;
  const covered = `${dinners} ${dinners === 1 ? 'dinner' : 'dinners'}`;

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView ref={scroller} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: tabSpace + 16 }}>
        <View style={styles.top}>
          <Text style={[type.xl, { flex: 1 }]} accessibilityRole="header">
            List
          </Text>
          {left > 0 && (
            <Pressable onPress={() => void shareList()} style={styles.share} accessibilityRole="button" accessibilityLabel="Share list" testID="list-share">
              <Icon name="share" size={18} color={color.ink} />
            </Pressable>
          )}
        </View>
        {total > 0 && (
          <View accessible accessibilityLabel={`${done} of ${total} in the basket${dinners ? `, for ${covered}` : ''}`}>
            <View style={styles.summary}>
              <Text style={[type.callout, { flexShrink: 1 }]} testID="grocery-progress">
                <Text style={type.bodyBold}>{`${done} of ${total}`}</Text> in the basket
              </Text>
              {dinners > 0 && <Text style={[type.callout, styles.mute]}>{`for ${covered}`}</Text>}
            </View>
            <View style={styles.track}>{done > 0 && <View style={[styles.bar, { width: `${(done / total) * 100}%` }]} />}</View>
          </View>
        )}

        {allDone ? (
          <Animated.View entering={anim(enter(0, reduceMotion))} testID="list-done">
            <View style={styles.doneCard}>
              <Text style={[type.l, styles.center]}>All done. Time to cook.</Text>
              <Text style={[type.callout, styles.center, styles.mute]}>{`${items(total)}${dinners ? ` · ${covered} covered` : ''}`}</Text>
            </View>
            {tonight && <Button label={startWords} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} testID="start-tonight" />}
            <LinkButton label={showBought ? 'Hide bought items' : `Show ${total} bought items`} onPress={() => setShowBought((v) => !v)} />
            {showBought && (
              <Animated.View entering={FadeIn.duration(180)}>
                {list}
                <LinkButton label="Clear the list" onPress={clearDone} />
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <>
            <AddItemField />
            {total === 0 ? (
              <Animated.View entering={anim(enter(0, reduceMotion))} style={styles.empty} testID="list-empty">
                <Text style={[type.m, styles.center]}>Nothing to buy yet.</Text>
                {tonight && <Button label="Add tonight’s ingredients" onPress={() => pushOnce({ pathname: '/add-to-list', params: { recipe: tonight.recipe.id, servings: String(tonight.recipe.servings) } })} style={{ marginTop: 16, alignSelf: 'stretch' }} testID="list-empty-tonight" />}
              </Animated.View>
            ) : (
              <>
                {list}
                {done > 0 && <LinkButton label="Clear bought" onPress={clearDone} />}
                <Text style={[type.footnote, styles.hint]}>Swipe right to tick an item, left to delete it.</Text>
              </>
            )}
          </>
        )}
      </ScrollView>
      <View style={[styles.statusBar, { height: insets.top }]} />
      {party && allDone && <ConfettiBurst key={party.n} count={28} from={party} />}
    </View>
  );
}

/** A quiet underlined action. */
function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.link}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

/** "+ Add an item": return adds it (commas add several). Empty, it offers "Paste a list". */
function AddItemField() {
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
    <View style={[styles.addField, focused && styles.addFocused]}>
      <Icon name="plus" size={20} color={color.ink2} />
      <TextInput
        maxFontSizeMultiplier={1.3}
        value={text}
        onChangeText={setText}
        placeholder="Add an item"
        placeholderTextColor={color.ink3}
        style={styles.addInput}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={add}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Add an item"
        testID="add-item-input"
      />
      {text.trim().length > 0 ? <LinkButton label="Add" onPress={add} /> : focused ? <LinkButton label="Paste a list" onPress={() => router.push('/add-items')} /> : null}
    </View>
  );
}

type RowActions = {
  toggle: (item: GroceryItem, quiet?: boolean, from?: { x: number; y: number }) => void;
  /** Swiped all the way right. */
  swipeTick: (item: GroceryItem) => void;
  remove: (item: GroceryItem) => void;
};
const GroceryRow = memo(function GroceryRow({ item, act }: { item: GroceryItem; act: RowActions }) {
  const onToggle = (quiet?: boolean, from?: { x: number; y: number }) => act.toggle(item, quiet, from);
  const onSwipeTick = () => act.swipeTick(item);
  const onDelete = () => act.remove(item);
  const { getRecipe, units } = useStore();
  const recipes = item.recipeIds.map((id) => getRecipe(id)).filter((r) => !!r);
  const names = recipes.map((r) => r.title);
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
  const snapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(snapTimer.current), []);
  const check = useRef<ViewInstance>(null);
  // The check lands: the circle squeezes a little, then springs back (Reduce Motion: nothing moves).
  const reduce = useReducedMotion();
  const bump = useSharedValue(1);
  const wasShown = useRef(shown);
  useEffect(() => {
    if (shown && !wasShown.current && !reduce) bump.set(withSequence(withTiming(0.78, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 380 })));
    wasShown.current = shown;
  }, [shown, reduce, bump]);
  const bumped = useAnimatedStyle(() => ({ transform: [{ scale: bump.get() }] }));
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
      if (check.current) check.current.measureInWindow((x, y, w, h) => done({ x: x + 14, y: y + h / 2 }));
      else done();
    };
    tickTimer.current = setTimeout(move, TICK_REST);
  };
  const amount = showAmount(item.quantity, item.unit, item.name, units, item.aisle).text;
  const sub = names.length > 1 ? `${names.length} recipes` : names[0];
  return (
    <ReanimatedSwipeable
      ref={swipeable}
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
        // A row that is still here after its action (a tick keeps the row) always snaps back; a deleted one is gone.
        if (direction === 'right') swipeable.current?.close();
        else {
          clearTimeout(snapTimer.current);
          snapTimer.current = setTimeout(() => swipeable.current?.close(), 900);
        }
        if (direction === 'right') {
          clearTimeout(tickTimer.current);
          setTicking(false);
          onSwipeTick();
        } else onDelete();
      }}
      onSwipeableClose={() => setTimeout(() => (swiping.current = false), 250)}
      renderLeftActions={(_, moved) => <SwipeAction moved={moved} side="left" tint={color.basil} icon={item.checked ? 'close' : 'check'} />}
      renderRightActions={(_, moved) => <SwipeAction moved={moved} side="right" tint={color.ink} icon="trash" />}
    >
      <Pressable
        ref={check}
        onPress={tick}
        style={styles.item}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: shown }}
        aria-checked={shown}
        accessibilityLabel={`${item.name}, ${amount}${combined ? ' total' : ''}${sub ? `, for ${names.length > 1 ? names.join(', ') : sub}` : ''}`}
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
        testID={`grocery-${item.key}`}>
        <Animated.View style={[styles.circle, shown && styles.circleOn, bumped]}>{shown && <Tick size={16} color={color.paper} />}</Animated.View>
        <View style={styles.what}>
          <Text style={[styles.itemName, shown && styles.struck]}>{item.name}</Text>
          {!shown && !!sub && (
            <View style={styles.from}>
              <Plate source={recipePhotos[recipes[0].id]?.square ?? (recipes[0].image || undefined)} name={recipes[0].title} mark={markOf(recipes[0])} size={18} />
              <Text style={[type.footnote, styles.fromText]} numberOfLines={1}>
                {sub}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.amount, shown && styles.struck]}>{amount}</Text>
      </Pressable>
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
function SwipeAction({ moved, side, tint, icon }: { moved: SharedValue<number>; side: 'left' | 'right'; tint: string; icon: IconName }) {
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
    <Animated.View style={[styles.swipeAction, { backgroundColor: tint, alignItems: side === 'left' ? 'flex-start' : 'flex-end' }, panel]}>
      <Animated.View style={grow}>
        <Icon name={icon} size={22} color={color.paper} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.paper },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  share: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginTop: 12 },
  track: { height: 10, borderRadius: 5, backgroundColor: color.fill, marginTop: 8, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5, backgroundColor: color.butter, borderBottomWidth: 2, borderBottomColor: color.butterDeep },
  mute: { color: color.ink2 },
  center: { textAlign: 'center' },
  addField: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingLeft: 18, paddingRight: 6, borderRadius: 26, backgroundColor: color.fill, borderWidth: 2, borderColor: color.fill, marginTop: 16 },
  addFocused: { borderColor: color.ink },
  addInput: { ...type.body, lineHeight: undefined, color: color.ink, flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 8, outlineStyle: 'none' } as never,
  aisle: { marginTop: 24 },
  aisleHead: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginBottom: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.line, backgroundColor: color.paper },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#CFCBC2', alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: color.basil, borderColor: color.basil },
  what: { flex: 1, minWidth: 0 },
  itemName: { ...type.body, color: color.ink },
  struck: { color: color.ink3, textDecorationLine: 'line-through' },
  from: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  fromText: { color: color.ink2, flexShrink: 1 },
  amount: { ...type.bodyBold, color: color.ink, maxWidth: '40%', textAlign: 'right' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 12, marginTop: 4 },
  linkText: { fontSize: 15, fontWeight: '600', color: color.ink, textDecorationLine: 'underline' },
  hint: { color: color.ink3, textAlign: 'center' },
  empty: { alignItems: 'center', paddingTop: 48 },
  doneCard: { paddingTop: 40, paddingBottom: 24, gap: 6 },
  // A row closing after a swipe clips what's inside it.
  rowBack: { backgroundColor: color.paper },
  rowClip: { overflow: 'hidden' },
  swipeAction: { width: '100%', height: '100%', justifyContent: 'center', paddingHorizontal: 32 },
});
