/**
 * Groceries (redesign 12, 13). A green bar with "1 OF 8 · 7 LEFT", the fox under a pile of bags,
 * "+ Add an item", then the list by aisle (a colored dot, the aisle, "2 LEFT"). Ticked items stay in
 * place and dim. Swipe right to tick, left to delete (with Undo).
 * Everything ticked: "We survived the store." with the tired fox sitting on the card, what you
 * covered, and one button to start tonight's dinner.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Share, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { ConfettiBurst } from '../../../components/ConfettiBurst';
import { Icon, type IconName } from '../../../components/Icon';
import { FOX_SIZE, Mascot, MascotPerch, foxReact } from '../../../components/mascot/Fox';
import { foxLine } from '../../../components/mascot/lineBank';
import { Bar, Card, CheckCircle, CountUp, Divider, MonoLabel, SpeechBubble, Tag, TextButton, accentOf, type Accent } from '../../../components/night';
import { PopButton } from '../../../components/pop';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { useToast } from '../../../components/Toast';
import { aisleOrder, type GroceryItem } from '../../../data/mock';
import { splitItems } from '../../../lib/groceries';
import { haptics } from '../../../lib/haptics';
import { XP } from '../../../lib/progress';
import { showAmount } from '../../../lib/scale';
import { playSound } from '../../../lib/sounds';
import { useTonightPick } from '../../../lib/tonightPick';
import { enter, leave, listLayout } from '../../../motion';
import { useStore } from '../../../state/store';
import { night, useTheme, typography, radii } from '../../../theme';
import { PressableScale } from '../../../components/PressableScale';

/** Each aisle's name on screen and its dot color. */
const AISLES: Record<string, { name: string; accent: Accent }> = {
  Produce: { name: 'Produce', accent: 'green' },
  Bakery: { name: 'Bakery', accent: 'saffron' },
  'Meat & Fish': { name: 'Meat & fish', accent: 'pink' },
  'Dairy & Eggs': { name: 'Dairy & eggs', accent: 'sky' },
  Pantry: { name: 'Pantry', accent: 'amber' },
  Other: { name: 'Other', accent: 'lilac' },
};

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
  const [party, setParty] = useState(0);
  const [showBought, setShowBought] = useState(false);

  const total = groceries.length;
  const done = groceries.filter((g) => g.checked).length;
  const left = total - done;
  const allDone = total > 0 && left === 0;
  const groups = useMemo(() => aisleOrder.map((aisle) => ({ aisle, items: groceries.filter((g) => g.aisle === aisle) })).filter((g) => g.items.length), [groceries]);
  // The dinners this list covers (each recipe once).
  const dinners = useMemo(() => new Set(groceries.flatMap((g) => g.recipeIds).filter((id) => getRecipe(id))).size, [groceries, getRecipe]);
  const word = dishWord(tonight?.recipe.title);

  const shareList = useCallback(async () => {
    const lines = aisleOrder.flatMap((aisle) => {
      const items = groceries.filter((g) => g.aisle === aisle && !g.checked);
      return items.length ? [AISLES[aisle]?.name ?? aisle, ...items.map((g) => `• ${g.name} (${showAmount(g.quantity, g.unit, g.name, units, g.aisle).text})`), ''] : [];
    });
    if (!lines.length) return toast({ message: 'Nothing left to share.', tone: 'info' });
    try {
      await Share.share({ title: 'Grocery list', message: ['Grocery list', '', ...lines].join('\n').trim() });
    } catch {
      toast({ message: 'Sharing isn’t available on this device', tone: 'warning' });
    }
  }, [groceries, toast, units]);

  // `quiet`: the row already ticked and played the sound itself (a tap); a swipe hasn't.
  const toggle = (item: GroceryItem, quiet = false) => {
    toggleGrocery(item.key);
    if (item.checked) return;
    if (!quiet) playSound('tick');
    // The last one: confetti, a chime and a success buzz.
    if (left === 1) {
      haptics.success();
      playSound('celebrate');
      setParty((n) => n + 1);
    }
  };
  const remove = (item: GroceryItem) => {
    haptics.warning();
    removeGrocery(item.key);
    toast({ message: `Removed ${item.name}`, icon: 'trash', tone: 'info', action: { label: 'Undo', onPress: undoGroceries } });
  };
  const clearDone = () => {
    const n = clearCompleted();
    setShowBought(false);
    toast({ message: `Cleared ${n} bought ${n === 1 ? 'item' : 'items'}`, icon: 'trash', tone: 'info', action: { label: 'Undo', onPress: undoGroceries } });
  };

  const list = groups.map((g, gi) => {
    const look = AISLES[g.aisle] ?? AISLES.Other;
    const a = accentOf(look.accent);
    const n = g.items.filter((i) => !i.checked).length;
    return (
      <Animated.View key={g.aisle} entering={enter(gi, reduceMotion)} style={{ marginTop: 24 }}>
        <View style={styles.aisleHead}>
          <View style={[styles.aisleDot, { backgroundColor: a.color }]} />
          <MonoLabel color={t.colors.label} style={{ flex: 1, ...typography.eyebrow }}>
            {look.name}
          </MonoLabel>
          <MonoLabel style={{ ...typography.eyebrow }}>{n ? `${n} left` : 'Done'}</MonoLabel>
        </View>
        {/* A removed row fades out while the rows below slide up into its place (no jumps). */}
        {g.items.map((item) => (
          <Animated.View key={item.key} exiting={leave(reduceMotion)} layout={listLayout(reduceMotion)}>
            <Divider />
            <GroceryRow item={item} onToggle={(quiet) => toggle(item, quiet)} onDelete={() => remove(item)} />
          </Animated.View>
        ))}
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
              {/* The counts roll as you tick. */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end' }} accessibilityElementsHidden>
                <CountUp to={done} ms={350} style={[t.type.label, { color: night.green, ...typography.footnote }]} />
                <MonoLabel color={night.green} style={{ ...typography.eyebrow }}>{allDone ? ` of ${total} · Done` : ` of ${total} · `}</MonoLabel>
                {!allDone && <CountUp to={left} ms={350} style={[t.type.label, { color: night.green, ...typography.footnote }]} />}
                {!allDone && <MonoLabel color={night.green} style={{ ...typography.eyebrow }}>{' left'}</MonoLabel>}
              </View>
            </View>
          </View>
        )}

        {allDone ? (
          <Animated.View entering={enter(0, reduceMotion)} testID="list-done">
            {/* The tired fox sits on the card's top edge, next to his bag. */}
            <View style={{ marginTop: 148 }}>
              <MascotPerch pose="tired" size={FOX_SIZE.side} side="top" center sink={4} says="listDone" sayVars={{ count: total, dinners }} />
              <Card bordered style={styles.doneCard}>
                <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center' }]}>We survived the store.</Text>
                <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 6 }]}>{foxLine('listDone', { count: total, dinners }, new Date().toDateString())}</Text>
                <View style={styles.doneChips}>
                  <Tag label={`${total} ${total === 1 ? 'item' : 'items'}`} accent="green" />
                  {dinners > 0 && <Tag label={`${dinners} ${dinners === 1 ? 'dinner' : 'dinners'} covered`} accent="sky" />}
                  <Tag label={`+${XP.listDone} XP`} accent="lilac" />
                </View>
              </Card>
            </View>
            {tonight && <PopButton label={`Start tonight’s ${word}`} onPress={() => router.push({ pathname: '/cook/[id]', params: { id: tonight.recipe.id } })} style={{ marginTop: 18 }} testID="start-tonight" />}
            <TextButton label={showBought ? 'Hide bought items' : `Show ${total} bought items`} onPress={() => setShowBought((v) => !v)} style={{ marginTop: 10 }} />
            {showBought && (
              <Animated.View entering={FadeIn.duration(180)}>
                {list}
                <TextButton label="Clear the list" color={t.colors.destructive} onPress={clearDone} style={{ marginTop: 18 }} />
              </Animated.View>
            )}
          </Animated.View>
        ) : (
          <>
            {total > 0 && (
              <View style={styles.foxRow}>
                <SpeechBubble tail="right" tailAt={0.5} style={{ flex: 1 }}>
                  {foxLine(left >= 8 ? 'longList' : 'shortList', { count: left, dinners, dish: tonight?.recipe.title }, `${new Date().toDateString()}:${left >= 8}`)}
                </SpeechBubble>
                {/* A long list overwhelms him; a short one makes him bounce. He hops when you tick. */}
                <Mascot pose={left >= 8 ? 'overwhelmed' : left >= 4 ? 'shopping' : 'playful'} size={FOX_SIZE.perch} style={{ marginLeft: 8 }} reacts mood={left >= 8 ? 'lively' : 'calm'} says={left >= 8 ? 'longList' : 'shortList'} sayVars={{ count: left, dinners }} testID="groceries-fox" />
              </View>
            )}
            <AddItemField />
            {total === 0 ? (
              <Animated.View entering={enter(0, reduceMotion)} style={styles.empty} testID="list-empty">
                <Mascot pose="doze" size={FOX_SIZE.side} shadow says="empty" />
                <Text style={[t.type.display, { color: t.colors.label, textAlign: 'center', marginTop: 16 }]}>Nothing to buy yet.</Text>
                <Text style={[t.type.body, { color: t.colors.secondaryLabel, textAlign: 'center', marginTop: 6 }]}>Add an item above, or let tonight’s dinner write the list.</Text>
                {tonight && (
                  <PopButton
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
      {party > 0 && allDone && <ConfettiBurst key={party} count={60} />}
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
    <View style={[styles.addField, { backgroundColor: night.card, borderColor: focused ? night.lilacLine : 'transparent' }]}>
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

function GroceryRow({ item, onToggle, onDelete }: { item: GroceryItem; onToggle: (quiet?: boolean) => void; onDelete: () => void }) {
  const t = useTheme();
  const { getRecipe, units } = useStore();
  const names = item.recipeIds.map((id) => getRecipe(id)?.title).filter((n): n is string => !!n);
  const combined = item.recipeIds.length > 1 && item.quantity > 0;
  // Ticking: the circle fills and the row dims right away (soft tick, light haptic); the list's
  // count follows a moment later. Unticking is immediate. Ticked rows stay in place, so "ticking"
  // is reset on every change (a row unticked later must not still look ticked).
  const [ticking, setTicking] = useState(false);
  const shown = item.checked || ticking;
  const tickTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(tickTimer.current), []);
  const swiping = useRef(false);
  const swipeable = useRef<SwipeableMethods>(null);
  const toggleNow = () => {
    clearTimeout(tickTimer.current);
    setTicking(false);
    onToggle();
  };
  const tick = () => {
    if (swiping.current || ticking) return;
    if (item.checked) {
      haptics.tap();
      return toggleNow();
    }
    haptics.medium();
    foxReact('hop');
    setTicking(true);
    playSound('tick');
    tickTimer.current = setTimeout(() => {
      onToggle(true);
      setTicking(false);
    }, 220);
  };
  const amount = showAmount(item.quantity, item.unit, item.name, units, item.aisle).text;
  const sub = names.length > 1 ? `${names.length} recipes` : names[0];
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
      <PressableScale
        onPress={tick}
        haptic={null}
        accessibilityRole="checkbox"
        aria-checked={shown}
        accessibilityLabel={`${item.name}, ${amount}${combined ? ' total' : ''}${sub ? `, for ${names.length > 1 ? names.join(', ') : sub}` : ''}`}
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
        style={[styles.row, { backgroundColor: night.bg }]}
        testID={`grocery-${item.key}`}
      >
        <CheckCircle checked={shown} />
        <DimWhen on={shown} style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.type.item, { color: shown ? t.colors.secondaryLabel : t.colors.label }]} numberOfLines={2}>
            {item.name}
          </Text>
          {sub ? (
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel, ...typography.callout }]} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </DimWhen>
        <DimWhen on={shown}>
          <Text style={[t.type.mono, { ...typography.body, color: shown ? t.colors.secondaryLabel : t.colors.label }]}>{amount}</Text>
        </DimWhen>
      </PressableScale>
    </ReanimatedSwipeable>
  );
}

/** The colored panel under a swiped row: green with a check (tick), pink with a bin (delete). */
/** Ticked: the text dims to 55% (180 ms) while the check pops. */
function DimWhen({ on, style, children }: { on: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(withTiming(on ? 1 : 0, { duration: 180 }));
  }, [on, v]);
  const dim = useAnimatedStyle(() => ({ opacity: 1 - v.get() * 0.45 }));
  return <Animated.View style={[style, dim]}>{children}</Animated.View>;
}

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
  foxRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  addField: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 18, paddingRight: 6, borderRadius: radii.input, borderWidth: 2, borderCurve: 'continuous', marginTop: 14 },
  addInput: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 10, outlineStyle: 'none' } as never,
  fieldButton: { paddingHorizontal: 10 },
  aisleHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  aisleDot: { width: 9, height: 9, borderRadius: radii.chip },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 18 },
  empty: { alignItems: 'center', paddingTop: 36, paddingHorizontal: 8 },
  doneCard: { paddingTop: 28, paddingBottom: 22, alignItems: 'stretch' },
  doneChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  swipeAction: { width: 96, height: '100%', justifyContent: 'center' },
  swipeTap: { width: 80, height: '100%', alignItems: 'center', justifyContent: 'center' },
});

