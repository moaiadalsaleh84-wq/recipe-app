/** 02–07: where the recipes are, how many, what stops them, and the two answers back. */
import { StyleSheet, View } from 'react-native';
import { recipePhotos } from '../../data/recipePhotos';
import { clock } from '../../lib/dinnerTime';
import { color, type } from '../../theme/brio';
import { Grain, OptionRow, Plate, Stamp, Tick } from '../brio';
import { Text } from '../Text';
import { smallHead, useCompact } from '../brio/compact';
import { Title } from './kit';
import { AFTER_TITLE_MS, Arrive, Card, RiseText } from './motion';
import { BookIcon, BookmarkIcon, CardIcon, ClockIcon, GlobeIcon, LockIcon, PhoneIcon, StackIcon, VideoIcon } from './icons';

export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

const SOURCES = [
  { id: 'videos', title: 'Saved videos', detail: 'TikTok, Instagram, YouTube', Icon: VideoIcon },
  { id: 'screenshots', title: 'Screenshots', detail: 'Somewhere in my camera roll', Icon: PhoneIcon },
  { id: 'tabs', title: 'Open browser tabs', detail: 'Recipe websites and blogs', Icon: GlobeIcon },
  { id: 'books', title: 'Cookbooks', detail: 'On the shelf', Icon: BookIcon },
  { id: 'cards', title: 'Handwritten cards', detail: 'From family', Icon: CardIcon },
];

export function Where({ picked, onPick }: { picked: string[]; onPick: (v: string[]) => void }) {
  const compact = useCompact();
  return (
    <>
      <Title sub="Pick all that apply. We’ll set Brio up for each one.">Where do your recipes live now?</Title>
      <View style={[styles.rows, compact && styles.rowsTight]}>
        {SOURCES.map(({ id, title, detail, Icon }, i) => (
          <Card key={id} i={i}>
            <OptionRow many title={title} detail={detail} icon={(c) => <Icon color={c} />} selected={picked.includes(id)} onPress={() => onPick(toggle(picked, id))} />
          </Card>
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
  const compact = useCompact();
  return (
    <>
      <Title sub="Across all of those places.">How many recipes have you saved, roughly?</Title>
      <View style={[styles.rows, compact && styles.rowsTight]}>
        {COUNTS.map((c, i) => (
          <Card key={c.id} i={i}>
          <OptionRow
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
          </Card>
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
  const compact = useCompact();
  return (
    <>
      <Title sub="No judgement. That gap is exactly what Brio is for.">And how many have you actually cooked?</Title>
      <View style={[styles.rows, compact && styles.rowsTight]}>
        {SHARES.map((s, i) => (
          <Card key={s.id} i={i}>
            <OptionRow title={s.title} selected={picked === s.id} onPress={() => onPick(s.id)} />
          </Card>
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
  const compact = useCompact();
  return (
    <>
      <RiseText style={[type.xl, styles.insightHead, compact && smallHead]}>It’s not you. Saving just feels like cooking.</RiseText>
      <Text style={[type.body, styles.insightBody]}>Tapping save gives you a small “done” feeling, so the recipe never gets made. Brio moves that feeling to the end.</Text>
      <Arrive delay={AFTER_TITLE_MS * 2} y={22} style={[styles.compare, compact && { marginTop: 16 }]}>
        <View style={[styles.side, compact && styles.sideTight, { backgroundColor: '#1C1C1C' }]}>
          <Text style={[type.footnote, styles.bold, { color: '#8F8A80' }]}>Other apps</Text>
          <View style={styles.middle}>
            <View style={styles.savedTile}>
              <BookmarkIcon color="#6F6B63" />
            </View>
          </View>
          <Text style={[type.s, styles.sideText, { color: color.paper }]}>{'Reward when\nyou save'}</Text>
        </View>
        <View style={[styles.side, compact && styles.sideTight, styles.butter]}>
          <Grain />
          <Text style={[type.footnote, styles.bold, { color: color.butterInk }]}>Brio</Text>
          <View style={styles.middle}>
            <Stamp size={100} seed="insight" backing day={String(today.getDate())} month={today.toLocaleString('en', { month: 'short' }).toLowerCase()} ring={`cooked by ${name.toLowerCase() || 'you'}`} />
          </View>
          <Text style={[type.s, styles.sideText]}>{'Reward when\nit’s on the plate'}</Text>
        </View>
      </Arrive>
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
  const compact = useCompact();
  return (
    <>
      <Title sub="Pick as many as you like.">What usually stops you from cooking them?</Title>
      <View style={[styles.rows, compact && styles.rowsTight]}>
        {BLOCKERS.map((b, i) => (
          <Card key={b.id} i={i}>
            <OptionRow many title={b.title} selected={picked.includes(b.id)} onPress={() => onPick(toggle(picked, b.id))} />
          </Card>
        ))}
      </View>
    </>
  );
}

/** True for everyone: they top the page up to three cards when only one or two reasons were picked. */
const ALSO = [
  { id: 'scale', answer: 'Every recipe is scaled to how many you cook for' },
  { id: 'list', answer: 'Put a recipe’s ingredients on your shopping list' },
];

/** 07: their own words back, each with what changes and a small picture of it. */
export function Answer({ picked }: { picked: string[] }) {
  const shown = BLOCKERS.filter((b) => (picked.length ? picked : DEFAULT_ANSWERS).includes(b.id));
  const also = ALSO.slice(0, Math.max(0, 3 - shown.length));
  const compact = useCompact();
  const card = (id: string, answer: string, quote?: string) => (
    <View key={id} style={[styles.card, compact && styles.cardTight]}>
      {!!quote && <Text style={[type.callout, styles.quote]}>{`“${quote}”`}</Text>}
      <View style={styles.answerRow}>
        <Text style={[type.s, styles.answer]}>{answer}</Text>
        <View style={[styles.visual, compact && styles.visualTight]}>
          <Proof id={id} />
        </View>
      </View>
    </View>
  );
  return (
    <>
      <Title>Got it. Here’s what changes.</Title>
      <View style={[styles.rows, compact ? styles.rowsTight : { marginTop: 22 }]}>
        {shown.map((b, i) => (
          <Card key={b.id} i={i}>
            {card(b.id, b.answer, b.title)}
          </Card>
        ))}
        {also.length > 0 && (
          <Card i={shown.length}>
            <Text style={[type.footnote, styles.alsoLabel]}>And also</Text>
          </Card>
        )}
        {also.map((b, i) => (
          <Card key={b.id} i={shown.length + i + 1}>
            {card(b.id, b.answer)}
          </Card>
        ))}
      </View>
    </>
  );
}

/** The small picture beside each answer. */
function Proof({ id }: { id: string }) {
  if (id === 'what')
    return (
      <View style={styles.note}>
        <Text style={styles.noteText}>Baked penne tonight?</Text>
        <Text style={[styles.noteText, { color: '#A9A49A', fontWeight: '400' }]}>{clock(17 * 60 + 30)}</Text>
      </View>
    );
  if (id === 'missing')
    return (
      <View style={styles.have} accessible accessibilityLabel="6 of 8 ingredients">
        <View style={styles.haveDot}>
          <Tick size={11} color="#fff" />
        </View>
        <Text numberOfLines={1} style={styles.haveText}>
          6 of 8
        </Text>
      </View>
    );
  if (id === 'forget')
    return (
      <View style={{ flexDirection: 'row' }}>
        {['butter-chicken', 'chicken-egg-ramen', 'chicken-green-curry'].map((r, i) => (
          <Plate key={r} source={recipePhotos[r].square} size={38} style={i ? { marginLeft: -12 } : undefined} />
        ))}
      </View>
    );
  if (id === 'long')
    return (
      <View style={styles.clock}>
        <ClockIcon quarters={2} />
      </View>
    );
  if (id === 'scale')
    return (
      <View style={{ flexDirection: 'row' }}>
        {[0, 1].map((i) => (
          <Plate key={i} source={recipePhotos['prawn-fried-rice'].square} size={42} style={i ? { marginLeft: -10 } : undefined} />
        ))}
      </View>
    );
  if (id === 'list')
    return (
      <View style={styles.list}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.listRow}>
            <View style={[styles.haveDot, i === 2 && styles.listEmpty]}>{i < 2 && <Tick size={11} color="#fff" />}</View>
            <View style={styles.listLine} />
          </View>
        ))}
      </View>
    );
  return <Plate source={recipePhotos['seared-garlic-steak'].square} size={58} />;
}

const styles = StyleSheet.create({
  rows: { gap: 10, marginTop: 20 },
  rowsTight: { gap: 8, marginTop: 12 },
  sideTight: { minHeight: 190, padding: 12 },
  private: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18 },
  bold: { fontWeight: '600' },
  insightHead: { color: color.butter, fontSize: 42, lineHeight: 42, marginTop: 22 },
  insightBody: { color: '#CFCAC0', marginTop: 14 },
  compare: { flexDirection: 'row', gap: 10, marginTop: 26 },
  side: { flex: 1, minHeight: 218, borderRadius: 24, padding: 16, overflow: 'hidden' },
  butter: { backgroundColor: color.butter },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  savedTile: { width: 84, height: 84, borderRadius: 24, backgroundColor: '#2A2A2A', alignItems: 'center', justifyContent: 'center' },
  sideText: { minHeight: 42 },
  insightNote: { color: '#8F8A80', marginTop: 16 },
  card: { borderRadius: 24, backgroundColor: color.fill, paddingHorizontal: 18, paddingVertical: 18, gap: 14, minHeight: 148, justifyContent: 'center' },
  cardTight: { paddingHorizontal: 14, paddingVertical: 12, gap: 8, minHeight: 112 },
  alsoLabel: { color: color.ink2, fontWeight: '700' },
  list: { gap: 6, padding: 10, borderRadius: 14, backgroundColor: color.paper },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  listEmpty: { backgroundColor: 'transparent', borderWidth: 2, borderColor: color.line },
  listLine: { width: 38, height: 6, borderRadius: 3, backgroundColor: color.line },
  quote: { color: color.ink2, fontStyle: 'italic' },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  answer: { flex: 1, fontSize: 19, lineHeight: 23 },
  visual: { width: 98, alignItems: 'flex-end' },
  visualTight: { width: 94 },
  note: { borderRadius: 14, backgroundColor: '#2B2B2B', paddingVertical: 10, paddingHorizontal: 10 },
  noteText: { fontSize: 12, lineHeight: 15, fontWeight: '700', color: '#fff' },
  have: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 9, borderRadius: 17, backgroundColor: color.basilSoft },
  haveDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: color.basil, alignItems: 'center', justifyContent: 'center' },
  haveText: { fontSize: 15, fontWeight: '700', color: color.basilText },
  clock: { width: 58, height: 58, borderRadius: 29, backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
});
