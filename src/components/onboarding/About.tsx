/** 02–07: where the recipes are, how many, what stops them, and the two answers back. */
import { StyleSheet, View } from 'react-native';
import { recipePhotos } from '../../data/recipePhotos';
import { clock } from '../../lib/dinnerTime';
import { color, type } from '../../theme/brio';
import { Grain, OptionRow, Plate, Stamp, Tick } from '../brio';
import { Text } from '../Text';
import { Title } from './kit';
import { BookIcon, BookmarkIcon, CardIcon, GlobeIcon, LockIcon, PhoneIcon, StackIcon, VideoIcon } from './icons';

export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

const SOURCES = [
  { id: 'videos', title: 'Saved videos', detail: 'TikTok, Instagram, YouTube', Icon: VideoIcon },
  { id: 'screenshots', title: 'Screenshots', detail: 'Somewhere in my camera roll', Icon: PhoneIcon },
  { id: 'tabs', title: 'Open browser tabs', detail: 'Recipe websites and blogs', Icon: GlobeIcon },
  { id: 'books', title: 'Cookbooks', detail: 'On the shelf', Icon: BookIcon },
  { id: 'cards', title: 'Handwritten cards', detail: 'From family', Icon: CardIcon },
];

export function Where({ picked, onPick }: { picked: string[]; onPick: (v: string[]) => void }) {
  return (
    <>
      <Title sub="Pick all that apply. We’ll set Brio up for each one.">Where do your recipes live now?</Title>
      <View style={styles.rows}>
        {SOURCES.map(({ id, title, detail, Icon }) => (
          <OptionRow key={id} many title={title} detail={detail} icon={(c) => <Icon color={c} />} selected={picked.includes(id)} onPress={() => onPick(toggle(picked, id))} />
        ))}
      </View>
    </>
  );
}

const COUNTS = [
  { id: 'few', title: 'A handful', detail: 'Under 20' },
  { id: 'stack', title: 'A good stack', detail: '20 to 100' },
  { id: 'many', title: 'Way too many', detail: '100 to 500' },
  { id: 'lost', title: 'I’ve lost count', detail: 'Honestly, no idea' },
];

export function Count({ picked, onPick }: { picked?: string; onPick: (v: string) => void }) {
  return (
    <>
      <Title sub="Across all of those places.">How many recipes have you saved, roughly?</Title>
      <View style={styles.rows}>
        {COUNTS.map((c, i) => (
          <OptionRow
            key={c.id}
            title={c.title}
            detail={c.detail}
            icon={(ink) =>
              c.id === 'lost' ? (
                <Text style={[type.m, { color: ink }]}>∞</Text>
              ) : (
                <StackIcon layers={(i + 1) as 1 | 2 | 3} color={picked === c.id ? color.butter : ink} />
              )
            }
            selected={picked === c.id}
            onPress={() => onPick(c.id)}
          />
        ))}
      </View>
    </>
  );
}

const SHARES = [
  { id: 'most', title: 'Most of them' },
  { id: 'half', title: 'About half' },
  { id: 'few', title: 'A few' },
  { id: 'none', title: 'Almost none' },
];

export function Cooked({ picked, onPick }: { picked?: string; onPick: (v: string) => void }) {
  return (
    <>
      <Title sub="No judgement. That gap is exactly what Brio is for.">And how many have you actually cooked?</Title>
      <View style={styles.rows}>
        {SHARES.map((s) => (
          <OptionRow key={s.id} title={s.title} selected={picked === s.id} onPress={() => onPick(s.id)} />
        ))}
      </View>
      <View style={styles.private}>
        <LockIcon color={color.ink2} />
        <Text style={[type.footnote, { color: color.ink2 }]}>Your answers stay on this phone.</Text>
      </View>
    </>
  );
}

/** 05, on black. */
export function Insight({ name }: { name: string }) {
  const today = new Date();
  return (
    <>
      <Text style={[type.xl, styles.insightHead]} accessibilityRole="header">
        It’s not you. Saving just feels like cooking.
      </Text>
      <Text style={[type.body, styles.insightBody]}>Tapping save gives you a small “done” feeling, so the recipe never gets made. Brio moves that feeling to the end.</Text>
      <View style={styles.compare}>
        <View style={[styles.side, { backgroundColor: '#1C1C1C' }]}>
          <Text style={[type.footnote, styles.bold, { color: '#8F8A80' }]}>Other apps</Text>
          <View style={styles.middle}>
            <View style={styles.savedTile}>
              <BookmarkIcon color="#6F6B63" />
            </View>
          </View>
          <Text style={[type.s, styles.sideText, { color: color.paper }]}>{'Reward when\nyou save'}</Text>
        </View>
        <View style={[styles.side, styles.butter]}>
          <Grain />
          <Text style={[type.footnote, styles.bold, { color: color.butterInk }]}>Brio</Text>
          <View style={styles.middle}>
            <Stamp size={100} seed="insight" backing day={String(today.getDate())} month={today.toLocaleString('en', { month: 'short' }).toLowerCase()} ring={`cooked by ${name.toLowerCase() || 'you'}`} />
          </View>
          <Text style={[type.s, styles.sideText]}>{'Reward when\nit’s on the plate'}</Text>
        </View>
      </View>
      <Text style={[type.callout, styles.insightNote]}>Every dinner you actually cook gets a stamp. Nothing else does.</Text>
    </>
  );
}

export const BLOCKERS = [
  { id: 'what', title: 'I don’t know what to make tonight', answer: 'One idea before dinner, picked from your own saves' },
  { id: 'missing', title: 'I’m missing an ingredient', answer: 'Brio checks what you have before you start' },
  { id: 'long', title: 'Recipes take too long', answer: 'Dinner ideas that fit the time you have' },
  { id: 'forget', title: 'I forget I even saved it', answer: 'Today shows what you saved, not what’s trending' },
  { id: 'tired', title: 'I’m too tired after work', answer: 'Quick, easy ideas for weeknights' },
];
/** Shown when nothing was picked: the three in the design. */
const DEFAULT_ANSWERS = ['what', 'missing', 'forget'];

export function Blockers({ picked, onPick }: { picked: string[]; onPick: (v: string[]) => void }) {
  return (
    <>
      <Title sub="Pick as many as you like.">What usually stops you from cooking them?</Title>
      <View style={styles.rows}>
        {BLOCKERS.map((b) => (
          <OptionRow key={b.id} many title={b.title} selected={picked.includes(b.id)} onPress={() => onPick(toggle(picked, b.id))} />
        ))}
      </View>
    </>
  );
}

/** 07: their own words back, each with what changes. */
export function Answer({ picked }: { picked: string[] }) {
  const shown = BLOCKERS.filter((b) => (picked.length ? picked : DEFAULT_ANSWERS).includes(b.id));
  return (
    <>
      <Title>Got it. Here’s what changes.</Title>
      <View style={[styles.rows, { marginTop: 22 }]}>
        {shown.map((b) => (
          <View key={b.id} style={styles.card}>
            <Text style={[type.callout, styles.quote]}>{`“${b.title}”`}</Text>
            <View style={styles.answerRow}>
              <Text style={[type.s, { flex: 1 }]}>{b.answer}</Text>
              <Proof id={b.id} />
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

/** The small picture beside three of the answers. */
function Proof({ id }: { id: string }) {
  if (id === 'what')
    return (
      <View style={styles.note}>
        <Text maxFontSizeMultiplier={1} style={styles.noteText}>
          Feta pasta tonight?
        </Text>
        <Text maxFontSizeMultiplier={1} style={[styles.noteText, { color: '#A9A49A', fontWeight: '400' }]}>
          {clock(17 * 60 + 30)}
        </Text>
      </View>
    );
  if (id === 'missing')
    return (
      <View style={styles.have} accessible accessibilityLabel="6 of 8 ingredients">
        <View style={styles.haveDot}>
          <Tick size={10} color="#fff" />
        </View>
        <Text maxFontSizeMultiplier={1} style={styles.haveText}>
          6 of 8
        </Text>
      </View>
    );
  if (id === 'forget')
    return (
      <View style={{ flexDirection: 'row' }}>
        {['butter-chicken', 'masala-dosa', 'mushroom-spaghetti'].map((r, i) => (
          <Plate key={r} source={recipePhotos[r].card} size={38} style={i ? { marginLeft: -12 } : undefined} />
        ))}
      </View>
    );
  return null;
}

const styles = StyleSheet.create({
  rows: { gap: 10, marginTop: 20 },
  private: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18 },
  bold: { fontWeight: '600' },
  insightHead: { color: color.butter, fontSize: 42, lineHeight: 43, marginTop: 22 },
  insightBody: { color: '#CFCAC0', marginTop: 14 },
  compare: { flexDirection: 'row', gap: 10, marginTop: 26 },
  side: { flex: 1, minHeight: 218, borderRadius: 24, padding: 16, overflow: 'hidden' },
  butter: { backgroundColor: color.butter },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  savedTile: { width: 84, height: 84, borderRadius: 24, backgroundColor: '#2A2A2A', alignItems: 'center', justifyContent: 'center' },
  sideText: { minHeight: 42 },
  insightNote: { color: '#8F8A80', marginTop: 16 },
  card: { borderRadius: 22, backgroundColor: color.fill, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, gap: 10 },
  quote: { color: color.ink2, fontStyle: 'italic', fontSize: 14 },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { width: 92, borderRadius: 12, backgroundColor: '#2B2B2B', paddingVertical: 7, paddingHorizontal: 8 },
  noteText: { fontSize: 10.5, lineHeight: 13, fontWeight: '700', color: '#fff' },
  have: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: color.basilSoft },
  haveDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: color.basil, alignItems: 'center', justifyContent: 'center' },
  haveText: { fontSize: 13, fontWeight: '700', color: color.basilText },
});
