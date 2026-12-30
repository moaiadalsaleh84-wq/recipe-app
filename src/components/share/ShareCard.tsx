/**
 * The four share cards, 9:16, made for Instagram and TikTok stories. Each is drawn at 360 × 640 points and saved as a
 * 1080 × 1920 picture (lib/captureCard). Brio style: butter, ink, stamps, a small "brio" at the bottom. What they say
 * comes from lib/shareCards (real numbers only).
 */
import type { ImageProps } from 'expo-image';
import { forwardRef, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CookedEntry } from '../../data/mock';
import { monthStampSize, type rescueCard, type savedVsCooked, type stampCard, type monthCard } from '../../lib/shareCards';
import { dinnerStamp } from '../../lib/stampSeed';
import { color, type } from '../../theme/brio';
import { Grain, Plate, Stamp } from '../brio';
import { Text } from '../Text';
import { Wordmark } from '../Wordmark';

export const CARD = { width: 360, height: 640 } as const;
const BUTTER_INK = color.butterInk;

type Source = ImageProps['source'];
type Mark = 'tiktok' | 'instagram' | 'youtube' | 'web' | 'own';
/** How a dish looks on a card: its picture (or none) and where it came from. */
export type Look = { source?: Source; title: string; mark: Mark };

const Frame = forwardRef<ComponentRef<typeof View>, { children: ReactNode; label: string }>(function Frame({ children, label }, ref) {
  return (
    <View ref={ref} collapsable={false} style={styles.card} accessible accessibilityLabel={label} testID="share-card">
      <Grain />
      {children}
      <View style={styles.brand}>
        {/* On a pill, so the butter "o" shows on the butter card. */}
        <View style={styles.pill}>
          <Wordmark size={22} />
        </View>
      </View>
    </View>
  );
});

/** "Saved 214. Cooked 12." with your real dishes: cooked ones bright, the ones still waiting dusty. */
export const SavedCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof savedVsCooked>; looks: Record<string, Look> }>(function SavedCard({ data, looks }, ref) {
  const [saved, cooked] = data.lines;
  return (
    <Frame ref={ref} label={`${saved} ${cooked}`}>
      <View style={styles.pad}>
        <Text style={styles.kicker}>{data.month.toUpperCase()}</Text>
        {!!data.name && <Text style={[type.s, styles.who]} numberOfLines={1}>{`${data.name}’s kitchen`}</Text>}
        <Text style={styles.huge} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{saved}</Text>
        <Text style={styles.huge} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{cooked}</Text>
        <Text style={[type.callout, styles.note]} numberOfLines={2}>{data.note}</Text>
        {data.dishes.length > 0 && (
          <>
            <View style={styles.dishes}>
              {data.dishes.map((d) => {
                const look = looks[d.id];
                return <Plate key={d.id} source={look?.source} name={look?.title} mark={look?.mark} size={86} dust={!d.cooked && d.stage > 0 ? { stage: d.stage as 1 | 2 | 3, seed: d.id } : null} />;
              })}
            </View>
            {data.dishes.some((d) => d.cooked) && data.dishes.some((d) => !d.cooked && d.stage > 0) && <Text style={[type.footnote, styles.note]}>Bright ones I cooked. Dusty ones are still waiting.</Text>}
          </>
        )}
      </View>
    </Frame>
  );
});

/** "12 dinners cooked in December" with that month's stamps. */
export const MonthCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof monthCard> }>(function MonthCard({ data }, ref) {
  const name = data.name ? `cooked by ${data.name.toLowerCase()}` : 'cooked';
  return (
    <Frame ref={ref} label={data.headline}>
      <View style={styles.pad}>
        <Text style={[type.l, styles.headline]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}>{data.headline}</Text>
        <View style={styles.panel}>
          {data.stamps.length === 0 ? (
            <View style={styles.hole} />
          ) : (
            <View style={styles.grid}>
              {data.stamps.map((c: CookedEntry) => {
                const s = dinnerStamp(c);
                return <Stamp key={c.date} size={monthStampSize(data.stamps.length)} seed={s.seed} day={s.day} month={s.month} ring={name} backing />;
              })}
            </View>
          )}
          {data.more > 0 && <Text style={[type.footnote, styles.more]}>{`and ${data.more} more`}</Text>}
        </View>
      </View>
    </Frame>
  );
});

function Dish({ look, entry, size = 236 }: { look: Look; entry: CookedEntry; size?: number }) {
  const s = dinnerStamp(entry);
  return (
    <View style={{ width: size, height: size, marginVertical: 14 }}>
      <Plate big source={look.source} name={look.title} mark={look.mark} size={size} />
      <View style={styles.stampSpot}>
        <Stamp size={Math.round(size * 0.58)} seed={s.seed} day={s.day} month={s.month} ring="cooked" backing />
      </View>
    </View>
  );
}

/** After cooking a dusty save: the dish, its stamp, and how long it waited. */
export const RescueCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof rescueCard>; look: Look; entry: CookedEntry }>(function RescueCard({ data, look, entry }, ref) {
  return (
    <Frame ref={ref} label={`${data.headline} ${data.title}`}>
      <View style={[styles.pad, styles.center]}>
        <Dish look={look} entry={entry} />
        <Text style={[type.l, styles.headCenter]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{data.headline}</Text>
        <Text style={[type.bodyBold, styles.sub]} numberOfLines={2}>{data.title}</Text>
      </View>
    </Frame>
  );
});

/** After any cook: the dish with its stamp, the date, and who cooked it. */
export const StampCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof stampCard>; look: Look; entry: CookedEntry }>(function StampCard({ data, look, entry }, ref) {
  return (
    <Frame ref={ref} label={`${data.title}. ${data.by}, ${data.date}`}>
      <View style={[styles.pad, styles.center]}>
        <Dish look={look} entry={entry} />
        <Text style={[type.l, styles.headCenter]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{data.title}</Text>
        <Text style={[type.bodyBold, styles.sub]}>{data.by}</Text>
        <Text style={[type.callout, styles.note, styles.centerText]}>{data.date}</Text>
      </View>
    </Frame>
  );
});

const styles = StyleSheet.create({
  card: { width: CARD.width, height: CARD.height, backgroundColor: color.butter, overflow: 'hidden' },
  pad: { flex: 1, paddingHorizontal: 28, paddingTop: 44, paddingBottom: 84, justifyContent: 'center' },
  center: { alignItems: 'center' },
  kicker: { fontSize: 13, fontWeight: '700', letterSpacing: 1.4, color: BUTTER_INK },
  who: { color: BUTTER_INK, marginTop: 4, marginBottom: 14 },
  huge: { ...type.xxl, fontSize: 64, lineHeight: 66, color: color.ink },
  note: { color: BUTTER_INK, marginTop: 10 },
  centerText: { textAlign: 'center' },
  dishes: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 28, paddingBottom: 4 },
  headline: { color: color.ink },
  headCenter: { textAlign: 'center', color: color.ink, marginTop: 12, alignSelf: 'stretch' },
  sub: { textAlign: 'center', color: BUTTER_INK, marginTop: 6 },
  panel: { marginTop: 18, backgroundColor: color.paper, borderRadius: 26, padding: 14, boxShadow: '0px 10px 24px -12px rgba(60,30,0,0.45)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  hole: { alignSelf: 'center', width: 96, height: 96, borderRadius: 48, borderWidth: 2, borderStyle: 'dashed', borderColor: color.line, margin: 40 },
  more: { color: color.ink2, textAlign: 'center', marginTop: 8 },
  stampSpot: { position: 'absolute', right: -22, bottom: -14 },
  brand: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center' },
  pill: { height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: color.paper, justifyContent: 'center', boxShadow: '0px 6px 14px -8px rgba(60,30,0,0.5)' },
});
