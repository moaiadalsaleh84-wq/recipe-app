/** 08–12: who eats, what they don't, how long, when, and their name. */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { recipePhotos } from '../../data/recipePhotos';
import type { Recipe } from '../../data/mock';
import { clock, ideaTime, minutesOf } from '../../lib/dinnerTime';
import { haptics } from '../../lib/haptics';
import { fitsDiet } from '../../lib/onboardingPicks';
import { color, type } from '../../theme/brio';
import { Chip, Plate, Stamp } from '../brio';
import { Text } from '../Text';
import { useCompact } from '../brio/compact';
import { toggle } from './About';
import { ClockIcon } from './icons';
import { Title } from './kit';
import { AFTER_TITLE_MS, Arrive, Card as Slot } from './motion';

export const TABLES = [
  { size: 1, title: 'Just me', big: '1' },
  { size: 2, title: 'Two of us', big: '2' },
  { size: 4, title: 'Family', big: '3–4' },
  { size: 6, title: 'A crowd', big: '5+' },
];

/** A choice with a butter face and an ink ring when picked. */
function Card({ on, onPress, label, style, children }: { on: boolean; onPress: () => void; label: string; style: object; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[style, styles.card, on && styles.cardOn]}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}>
      {children}
    </Pressable>
  );
}

export function Household({ size, onPick }: { size: number; onPick: (n: number) => void }) {
  const compact = useCompact();
  return (
    <>
      <Title sub="Every recipe gets scaled to this, so you never do the maths.">Who are you cooking for?</Title>
      <View style={[styles.grid, compact && { marginTop: 14 }]} accessibilityRole="radiogroup">
        {TABLES.map((t, i) => (
          <Slot key={t.size} i={i} style={styles.tableSlot}>
          <Card on={size === t.size} onPress={() => onPick(t.size)} label={`${t.title}, ${t.big}`} style={[styles.table, compact && styles.tableTight]}>
            <Text maxFontSizeMultiplier={1} style={[type.xxl, compact && styles.bigTight]}>
              {t.big}
            </Text>
            <Text style={type.s}>{t.title}</Text>
          </Card>
          </Slot>
        ))}
      </View>
    </>
  );
}

/** What's stored (lib/onboardingPicks reads these names) and what the chip says. */
export const DIETS = [
  ['Vegetarian'],
  ['Vegan'],
  ['Pescatarian'],
  ['No pork'],
  ['Halal'],
  ['Gluten free', 'Gluten-free'],
  ['Dairy free', 'Dairy-free'],
  ['Nut allergy'],
  ['No shellfish', 'Shellfish'],
  ['Not too spicy'],
  ['Low carb'],
];

export function Diet({ picked, onPick, onNone }: { picked: string[]; onPick: (v: string[]) => void; onNone: () => void }) {
  const compact = useCompact();
  return (
    <>
      <Title sub="We’ll leave recipes that don’t fit out of your dinner ideas.">Anything you don’t eat?</Title>
      <View style={[styles.chips, compact && { marginTop: 14 }]}>
        {DIETS.map(([id, label = id], i) => (
          <Slot key={id} i={i}>
            <Chip large tick label={label} selected={picked.includes(id)} onPress={() => onPick(toggle(picked, id))} />
          </Slot>
        ))}
      </View>
      <Text style={[type.footnote, styles.allergy]}>With an allergy, always check the ingredients and labels yourself.</Text>
      <Pressable onPress={onNone} hitSlop={10} style={styles.all} accessibilityRole="button" testID="ob-eat-all">
        <Text style={[type.callout, styles.bold]}>I eat everything</Text>
      </Pressable>
    </>
  );
}

export const TIMES = [
  { max: 15, label: '15' },
  { max: 30, label: '30' },
  { max: 45, label: '45' },
  { max: 60, label: '60+' },
];

/** Three real dinners that fit: a quick one, a middle one and the longest. */
function examples(recipes: Recipe[], max: number, diets: string[]) {
  const fit = recipes
    .filter((r) => r.image && (r.category === 'Dinner' || r.category === 'Lunch') && (max >= 60 || r.minutes <= max) && fitsDiet(r, diets))
    .sort((a, b) => a.minutes - b.minutes || a.title.localeCompare(b.title));
  if (fit.length <= 3) return fit;
  return [fit[0], fit[Math.floor(fit.length / 2)], fit[fit.length - 1]];
}

export function Weeknight({ max, onPick, weekends, onWeekends, recipes, diets }: { max: number; onPick: (n: number) => void; weekends: boolean; onWeekends: (v: boolean) => void; recipes: Recipe[]; diets: string[] }) {
  const fit = examples(recipes, max, diets);
  const compact = useCompact();
  return (
    <>
      <Title>On a weeknight, dinner can take…</Title>
      <View style={[styles.times, compact && { marginTop: 14 }]} accessibilityRole="radiogroup">
        {TIMES.map((t, i) => (
          <Slot key={t.max} i={i} style={styles.timeSlot}>
          <Card on={max === t.max} onPress={() => onPick(t.max)} label={`${t.label} minutes`} style={[styles.time, compact && { height: 96 }]}>
            <ClockIcon quarters={(i + 1) as 1 | 2 | 3 | 4} />
            <Text maxFontSizeMultiplier={1.2} style={[type.m, styles.timeNumber]}>
              {t.label}
            </Text>
            <Text maxFontSizeMultiplier={1.2} style={[type.caption, { color: color.ink2 }]}>
              min
            </Text>
          </Card>
          </Slot>
        ))}
      </View>
      <Text style={[type.footnote, styles.bold, styles.fits, compact && { marginTop: 14 }]}>{fit.length ? 'That fits recipes like' : 'Our own recipes all take a bit longer. Yours can be quicker.'}</Text>
      {fit.map((r, i) => (
        <Slot key={r.id} i={i + TIMES.length}>
        <View style={[styles.example, compact && { height: 48 }, i > 0 && styles.line]}>
          <Plate source={recipePhotos[r.id]?.card ?? r.image!} size={40} />
          <Text numberOfLines={1} style={[type.callout, styles.bold, { flex: 1 }]}>
            {r.title}
          </Text>
          <Text style={[type.callout, { color: color.ink2 }]}>{`${r.minutes} min`}</Text>
        </View>
        </Slot>
      ))}
      <Pressable
        onPress={() => {
          haptics.select();
          onWeekends(!weekends);
        }}
        style={styles.weekends}
        accessibilityRole="switch"
        accessibilityState={{ checked: weekends }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.callout, styles.bold]}>Weekends can take longer</Text>
          <Text style={[type.footnote, { color: color.ink2 }]}>Slow stuff gets saved for Sat and Sun</Text>
        </View>
        <View style={[styles.switch, !weekends && { backgroundColor: '#D9D6CF' }]}>
          <View style={[styles.knob, weekends ? { right: 2, backgroundColor: color.butter } : { left: 2, backgroundColor: '#fff' }]} />
        </View>
      </Pressable>
    </>
  );
}

/** 16:00 to 22:00, every half hour. */
const SLOTS = Array.from({ length: 13 }, (_, i) => clock(16 * 60 + i * 30));
const NIGHTS = [2, 3, 4, 5, 6, 7];

/** The daily idea as it looks when it arrives. */
function IdeaPreview({ time, note, style }: { time: string; note: string; style?: object }) {
  return (
    <View style={[styles.preview, style]}>
      <View style={styles.appIcon}>
        <Text maxFontSizeMultiplier={1} style={styles.appLetter}>
          b
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.previewText}>
          <Text style={styles.previewBold}>Baked penne tonight?</Text> <Text style={{ color: '#A9A49A' }}>{time}</Text>
        </Text>
        <Text style={[styles.previewText, { color: '#D7D2C8' }]}>{note}</Text>
      </View>
    </View>
  );
}

/** Right after the first answer: what a daily idea looks like, and whether they want it. */
export function Ideas({ time }: { time: string }) {
  const compact = useCompact();
  return (
    <>
      <Arrive delay={AFTER_TITLE_MS} y={-28} style={{ marginTop: compact ? 16 : 40 }}>
        <IdeaPreview time={time} note="40 min. Picked from your own saves." style={{ marginTop: 0 }} />
      </Arrive>
      <Title sub="An hour before dinner. Never more than one a day.">Want one idea like this a day?</Title>
    </>
  );
}

export function When({ dinner, onDinner, nights, onNights, ideas }: { dinner: string; onDinner: (v: string) => void; nights: number; onNights: (n: number) => void; /** They said yes to the daily idea: show when it now arrives. */ ideas: boolean }) {
  const compact = useCompact();
  const ROW = compact ? 46 : 56;
  const list = useRef<ScrollViewInstance>(null);
  const [start] = useState(() => Math.max(0, SLOTS.indexOf(dinner)) * ROW);
  // Only a finger dragging the wheel (or tapping a time) changes the answer. The wheel also scrolls by itself
  // while it places itself or the page is laid out again, and that must never be saved.
  const dragging = useRef(false);
  const scrolled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const slot = SLOTS[Math.max(0, Math.min(SLOTS.length - 1, Math.round(e.nativeEvent.contentOffset.y / ROW)))];
    if (!dragging.current || slot === dinner) return;
    haptics.select();
    onDinner(slot);
  };
  return (
    <>
      <Title>When’s dinner, usually?</Title>
      <View style={[styles.wheel, { height: ROW * 3 }, compact && { marginTop: 12 }]}>
        <View style={[styles.selected, { top: ROW, height: ROW }]} />
        <ScrollView
          ref={list}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={ROW}
          decelerationRate="fast"
          contentOffset={{ x: 0, y: start }}
          onLayout={() => list.current?.scrollTo({ y: start, animated: false })}
          onScroll={scrolled}
          onScrollBeginDrag={() => (dragging.current = true)}
          onMomentumScrollEnd={(e) => {
            scrolled(e);
            dragging.current = false;
          }}
          onScrollEndDrag={(e) => {
            // A flick goes on to momentum, which finishes it.
            if (Math.abs(e.nativeEvent.velocity?.y ?? 0) > 0.05) return;
            scrolled(e);
            dragging.current = false;
          }}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingVertical: ROW }}
          testID="ob-wheel">
          {SLOTS.map((s, i) => (
            <Pressable key={s} style={[styles.slot, { height: ROW }]} onPress={() => {
              dragging.current = false;
              haptics.select();
              onDinner(s);
              list.current?.scrollTo({ y: i * ROW, animated: true });
            }} accessibilityRole="button" accessibilityState={{ selected: s === dinner }}>
              <Text maxFontSizeMultiplier={1} style={[type.m, s === dinner ? styles.slotOn : styles.slotOff]}>
                {s}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <Text style={[type.s, styles.nightsQ, compact && { marginTop: 14 }]}>How many nights a week do you want to cook?</Text>
      <View style={styles.nights} accessibilityRole="radiogroup">
        {NIGHTS.map((n) => (
          <Card key={n} on={nights === n} onPress={() => onNights(n)} label={`${n} nights`} style={styles.night}>
            <Text maxFontSizeMultiplier={1.2} style={type.m}>
              {n}
            </Text>
          </Card>
        ))}
      </View>
      <Text style={[type.footnote, { color: color.ink2, marginTop: 8 }]}>Start small. Three is easy to keep, and you can change it anytime.</Text>
      {ideas && <IdeaPreview time={ideaTime(clock(minutesOf(dinner)))} note="Your daily idea, an hour before dinner." style={compact ? { marginTop: 12 } : undefined} />}
    </>
  );
}

export function Name({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: () => void }) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  // The keyboard opens by itself; asked again once the page has faded in.
  useEffect(() => {
    const id = setTimeout(() => field.current?.focus(), 250);
    return () => clearTimeout(id);
  }, []);
  const name = value.trim().split(/\s+/)[0];
  const today = new Date();
  return (
    <>
      <Title>Last one. What should we call you?</Title>
      <TextInput
        ref={field}
        value={value}
        onChangeText={onChange}
        autoFocus
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        onSubmitEditing={onDone}
        maxLength={24}
        maxFontSizeMultiplier={1}
        selectionColor={color.butterDeep}
        accessibilityLabel="Your first name"
        style={styles.field}
        testID="ob-name"
      />
      <View style={styles.stampRow}>
        <Stamp size={76} seed="name" day={String(today.getDate())} month={today.toLocaleString('en', { month: 'short' }).toLowerCase()} ring={`cooked by ${name?.toLowerCase() || 'you'}`} />
        <Text style={[type.callout, { color: color.ink2, flex: 1 }]}>
          It goes on your stamps. Every dinner you cook says <Text style={[type.callout, styles.bold]}>{`cooked by ${name || 'you'}`}</Text>.
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '600' },
  card: { backgroundColor: color.fill, borderWidth: 2.5, borderColor: 'transparent' },
  cardOn: { backgroundColor: color.butter, borderColor: color.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 22 },
  tableSlot: { width: '48%', flexGrow: 1 },
  table: { height: 152, borderRadius: 24, padding: 11.5, justifyContent: 'center', alignItems: 'center', gap: 4 },
  tableTight: { height: 128 },
  bigTight: { fontSize: 40, lineHeight: 42 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 },
  allergy: { color: color.ink2, marginTop: 18 },
  all: { alignSelf: 'center', marginTop: 18, minHeight: 32, justifyContent: 'center' },
  times: { flexDirection: 'row', gap: 8, marginTop: 24 },
  timeSlot: { flex: 1 },
  time: { height: 112, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 4 },
  timeNumber: { fontSize: 26, lineHeight: 30 },
  fits: { color: color.ink2, marginTop: 22, marginBottom: 4 },
  example: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 56 },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  weekends: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, borderRadius: 20, backgroundColor: color.fill, paddingVertical: 12, paddingHorizontal: 14 },
  switch: { width: 51, height: 31, borderRadius: 16, backgroundColor: color.ink },
  knob: { position: 'absolute', top: 2, width: 27, height: 27, borderRadius: 14 },
  wheel: { marginTop: 18, borderRadius: 26, backgroundColor: color.fill, overflow: 'hidden' },
  selected: { position: 'absolute', left: 12, right: 12, borderRadius: 16, backgroundColor: '#fff', boxShadow: '0px 2px 8px rgba(0,0,0,0.08)' },
  slot: { alignItems: 'center', justifyContent: 'center' },
  slotOn: { fontSize: 34, lineHeight: 40 },
  slotOff: { color: '#B7B2A8' },
  nightsQ: { marginTop: 22 },
  nights: { flexDirection: 'row', gap: 8, marginTop: 12 },
  night: { flex: 1, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, borderRadius: 20, paddingVertical: 11, paddingHorizontal: 12, backgroundColor: '#2B2B2B' },
  appIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
  appLetter: { ...type.m, fontSize: 26, lineHeight: 30 },
  previewText: { fontSize: 13, lineHeight: 17, color: '#fff' },
  previewBold: { fontWeight: '700', color: '#fff' },
  field: { marginTop: 26, height: 72, borderRadius: 22, borderWidth: 2.5, borderColor: color.ink, paddingHorizontal: 18, fontFamily: 'BrioDisplay-ExtraBold', fontSize: 34, color: color.ink, outlineStyle: 'none' } as never,
  stampRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20 },
});
