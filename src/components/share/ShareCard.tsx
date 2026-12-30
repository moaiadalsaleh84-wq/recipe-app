/**
 * The four share cards, 9:16, made for Instagram and TikTok stories. Each is drawn at 360 × 640 points and saved as a
 * 1080 × 1920 picture (lib/captureCard). Brio only: butter, ink, white, and tomato for stamp ink. What they say comes
 * from lib/shareCards (real numbers only).
 *
 * Stories put the app's own buttons over the top 14% and the bottom 20%, so no text goes there (the stamps and photos
 * may bleed into them): everything sits between y 90 and 512, and the "brio" wordmark just above the bottom 20%.
 */
import { Image, type ImageProps } from 'expo-image';
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CookedEntry } from '../../data/mock';
import type { MilestoneId } from '../../lib/milestones';
import { dishSize, type Day, type milestoneCard, type monthCard, type recapCard, type rescueCard, type savedVsCooked, type stampCard } from '../../lib/shareCards';
import { dinnerStamp } from '../../lib/stampSeed';
import { color, type } from '../../theme/brio';
import { Grain, Plate, Stamp } from '../brio';
import { CARD_PATTERN_OPACITY } from '../brio/BrioPattern';
import { Dust } from '../brio/Dust';
import { MilestoneStamp } from '../brio/MilestoneStamp';
import { Text } from '../Text';

export const CARD = { width: 360, height: 640 } as const;
/** Nothing readable above this line or below the next one. */
const SAFE_TOP = 90;
const SAFE_BOTTOM = 512;
const BUTTER_INK = color.butterInk;
const SIDE = 24;

type Source = ImageProps['source'];
type Mark = 'tiktok' | 'instagram' | 'youtube' | 'web' | 'own';
/** How a dish looks on a card: its picture (or none) and where it came from. */
export type Look = { source?: Source; title: string; mark: Mark };

type FrameProps = { children: ReactNode; label: string; /** A card that is mostly picture: no butter, no grain. */ bleed?: boolean };

const Frame = forwardRef<ComponentRef<typeof View>, FrameProps>(function Frame({ children, label, bleed }, ref) {
  return (
    <View ref={ref} collapsable={false} style={styles.card} accessible accessibilityLabel={label} testID="share-card">
      {!bleed && <Grain pattern={CARD_PATTERN_OPACITY} />}
      {children}
    </View>
  );
});

/** "brio" in ink, with what it is for. Sits just above the bottom 20%. `pill`: on white, over a photo. */
function Brand({ pill, onButter }: { pill?: boolean; onButter?: boolean }) {
  return (
    <View style={[styles.brand, pill && styles.brandPill]} pointerEvents="none">
      <Text style={styles.wordmark} accessibilityRole="header" maxFontSizeMultiplier={1}>brio</Text>
      <Text style={[type.footnote, styles.tagline, onButter && { color: color.ink }]} maxFontSizeMultiplier={1}>Cook what you save</Text>
    </View>
  );
}

/** The dish's picture filling its space; with no picture, the butter plate with its mark (the same as everywhere in the app). */
function Photo({ look, children, plateSize = 170, bottomInset = 0 }: { look: Look; children?: ReactNode; plateSize?: number; /** Without a picture the plate sits in the space above this many points from the bottom. */ bottomInset?: number }) {
  // A picture that can't load is the plate too, never an empty block.
  const [failed, setFailed] = useState<unknown>(null);
  const shown = !!look.source && failed !== look.source;
  return (
    <View style={StyleSheet.absoluteFill}>
      {shown && look.source ? (
        <Image source={look.source} contentFit="cover" onError={() => setFailed(look.source)} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.noPhoto, { bottom: bottomInset }]}>
          <Plate source={undefined} name={look.title} mark={look.mark} size={plateSize} />
        </View>
      )}
      {children}
    </View>
  );
}

/* ---------------------------------- 1. Saved vs cooked ---------------------------------- */

export const SavedCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof savedVsCooked>; looks: Record<string, Look> }>(function SavedCard({ data, looks }, ref) {
  const [saved, cooked] = data.lines;
  const size = dishSize(data.dishes.length);
  const stamp = size > 80 ? 46 : 38;
  return (
    <Frame ref={ref} label={`${saved} ${cooked}`}>
      <View style={styles.body}>
        <Text style={styles.kicker}>{[data.month.toUpperCase(), data.name && data.name.toUpperCase()].filter(Boolean).join('  ·  ')}</Text>
        <Text style={[styles.huge, { fontSize: data.size, lineHeight: data.size + 2 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1}>{saved}</Text>
        <Text style={[styles.huge, { fontSize: data.size, lineHeight: data.size + 2 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1}>{cooked}</Text>
        {data.dishes.length > 0 ? (
          <View style={styles.dishes}>
            {data.dishes.map((d) => {
              const look = looks[d.id];
              const mark = d.entry && dinnerStamp(d.entry);
              return (
                <View key={d.id} style={{ width: size, height: size }}>
                  {/* Cooked: bright, with its stamp. */}
                  <Plate source={look?.source} name={look?.title} mark={look?.mark} size={size} flat />
                  {/* Still waiting: as dusty as it really is. Fresh: only slightly faded. Old: dust and the cobweb. */}
                  {!d.cooked && (d.stage > 0 ? <Dust stage={d.stage as 1 | 2 | 3} seed={d.id} radius={size / 2} size={size} /> : <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: color.fill, opacity: 0.32 }]} />)}
                  {d.cooked && !!mark && (
                    <View style={styles.dishStamp}>
                      <Stamp size={stamp} seed={mark.seed} day={mark.day} month={mark.month} ring="cooked" backing />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={[type.m, styles.empty]}>{data.note}</Text>
        )}
      </View>
      <Brand onButter />
    </Frame>
  );
});

/* ---------------------------------- 2. This month ---------------------------------- */

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** A month on a loyalty card: Monday to Sunday, a stamp on every day you cooked, a faint dashed circle on the others. */
export const MonthCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof monthCard> }>(function MonthCard({ data }, ref) {
  const ring = data.name ? `cooked by ${data.name.toLowerCase()}` : 'cooked';
  const cell = 41;
  // A month of six weeks gets slightly shorter rows so it still clears the wordmark.
  const row = data.weeks.length > 5 ? 36 : 41;
  return (
    <Frame ref={ref} label={`${data.lines[0]} ${data.lines[1]}`}>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1}>{data.lines[0]}</Text>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1}>{data.lines[1]}</Text>
        <View style={styles.calendar}>
          <View style={styles.week}>
            {DAYS.map((d, i) => (
              <Text key={i} style={[styles.dayName, { width: cell }]}>{d}</Text>
            ))}
          </View>
          {data.weeks.map((week, w) => (
            <View key={w} style={styles.week}>
              {week.map((d: Day, i) => (
                <View key={i} style={[styles.cell, { width: cell, height: row }]}>
                  {d &&
                    (d.entry ? (
                      <Stamp size={row - 4} seed={dinnerStamp(d.entry).seed} day={dinnerStamp(d.entry).day} month={dinnerStamp(d.entry).month} ring={ring} />
                    ) : (
                      <View style={[styles.empty1, { width: row - 6, height: row - 6, borderRadius: (row - 6) / 2 }]}>
                        <Text style={styles.emptyDay} maxFontSizeMultiplier={1}>{d.day}</Text>
                      </View>
                    ))}
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
      <Brand onButter />
    </Frame>
  );
});

/* ---------------------------------- 3. Rescued ---------------------------------- */

/** Before and after: the dusty photo on top, the clean one below with its stamp, and how long it waited between them. */
export const RescueCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof rescueCard>; look: Look; entry: CookedEntry }>(function RescueCard({ data, look, entry }, ref) {
  const s = dinnerStamp(entry);
  return (
    <Frame ref={ref} label={`${data.headline} ${data.title}. ${data.savedLabel}. ${data.cookedLabel}.`} bleed>
      <View style={[styles.half, { top: 0 }]}>
        <Photo look={look} plateSize={150}>
          <Dust stage={3} grey seed={entry.recipeId} size={300} />
        </Photo>
        <Text style={[styles.chip, { top: SAFE_TOP + 4, left: SIDE }]} maxFontSizeMultiplier={1}>{data.savedLabel}</Text>
      </View>
      <View style={styles.band}>
        <Grain pattern={CARD_PATTERN_OPACITY} />
        <Text style={styles.headline} numberOfLines={2} maxFontSizeMultiplier={1}>{data.headline}</Text>
      </View>
      <View style={[styles.half, { top: 380, bottom: 0, height: undefined }]}>
        <Photo look={look} plateSize={150} />
        <Text style={[styles.chip, { top: 394 - 380, left: SIDE }]} maxFontSizeMultiplier={1}>{data.cookedLabel}</Text>
        <View style={styles.rescueStamp}>
          <Stamp size={84} seed={s.seed} day={s.day} month={s.month} ring="cooked" backing />
        </View>
      </View>
      <Brand pill />
    </Frame>
  );
});

/* ---------------------------------- 4. My dinner ---------------------------------- */

/** The dish fills the card; its big stamp in a corner; the name in big type on a butter band; who cooked it, and when. */
export const StampCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof stampCard>; look: Look; entry: CookedEntry }>(function StampCard({ data, look, entry }, ref) {
  const s = dinnerStamp(entry);
  return (
    <Frame ref={ref} label={`${data.title}. ${data.line}`} bleed>
      <Photo look={look} plateSize={200} bottomInset={310}>
        <View style={styles.cornerStamp}>
          <Stamp size={132} seed={s.seed} day={s.day} month={s.month} ring="cooked" backing />
        </View>
      </Photo>
      <View style={styles.dinnerBand}>
        <Grain pattern={CARD_PATTERN_OPACITY} />
        <Text style={styles.dishName} numberOfLines={2} maxFontSizeMultiplier={1}>{data.title}</Text>
        <Text style={[type.bodyBold, styles.byline]} numberOfLines={1} maxFontSizeMultiplier={1}>{data.line}</Text>
      </View>
      <Brand onButter />
    </Frame>
  );
});

/** A milestone stamp, as big as the card allows, with the real dishes that earned it as small photos under it. */
export const MilestoneCard = forwardRef<
  ComponentRef<typeof View>,
  { data: ReturnType<typeof milestoneCard>; id: MilestoneId; dishes: { look: Look; key: string }[]; more: number }
>(function MilestoneCard({ data, id, dishes, more }, ref) {
  const dot = dishes.length > 5 ? 38 : 44;
  return (
    <Frame ref={ref} label={`${data.title} stamp. ${data.how}. ${data.line}${dishes.length ? `. ${dishes.map((d) => d.look.title).join(', ')}${more ? ` and ${more} more` : ''}` : ''}`}>
      <View style={[styles.body, { alignItems: 'center' }]}>
        <Text style={[styles.kicker, { textAlign: 'center' }]} maxFontSizeMultiplier={1}>STAMP EARNED</Text>
        <MilestoneStamp id={id} size={224} />
        <Text style={styles.milestoneTitle} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>{data.title}</Text>
        <Text style={styles.milestoneDate} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>{data.by ? `${data.by} · ${data.date}` : data.date}</Text>
        {dishes.length > 0 && (
          <View style={styles.earners}>
            {dishes.map((d) => (
              <View key={d.key} style={{ width: dot, height: dot }}>
                <Plate source={d.look.source} name={d.look.title} mark={d.look.mark} size={dot} flat />
              </View>
            ))}
            {more > 0 && <Text style={styles.earnersMore} maxFontSizeMultiplier={1}>{`+${more}`}</Text>}
          </View>
        )}
      </View>
      <Brand onButter />
    </Frame>
  );
});

/** "3 dinners this week.": the headline, Monday to Sunday with the week's real dishes, then rescued saves and new stamps. */
export const RecapCard = forwardRef<ComponentRef<typeof View>, { data: ReturnType<typeof recapCard>; looks: Record<string, Look>; ring: string }>(function RecapCard({ data, looks, ring }, ref) {
  // Each day is 1/8 of the card wide: the row runs a little past the text margins.
  const cell = 48;
  return (
    <Frame ref={ref} label={`${data.label}. ${data.dishes.map((d) => `${d.dow} ${d.title}`).join(', ')}${data.rescuedLine ? `. ${data.rescuedLine}` : ''}${data.stamps.length ? `. New: ${data.stamps.map((s) => s.title).join(', ')}` : ''}`}>
      <View style={styles.body}>
        <Text style={styles.kicker} numberOfLines={1} maxFontSizeMultiplier={1}>{data.kicker}</Text>
        {data.lines.map((l) => (
          <Text key={l} style={[styles.huge, { fontSize: data.size, lineHeight: data.size + 2 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1}>{l}</Text>
        ))}
        <View style={styles.weekRow}>
          {data.days.map((d, i) => {
            const mark = d.entry && dinnerStamp(d.entry);
            const look = d.entry ? looks[d.entry.date] : undefined;
            return (
              <View key={i} style={{ width: cell, alignItems: 'center' }}>
                <Text style={styles.weekLetter} maxFontSizeMultiplier={1}>{d.letter}</Text>
                {d.entry ? (
                  <View style={{ width: cell - 3, height: cell - 3 }}>
                    <Plate source={look?.source} name={look?.title} mark={look?.mark} size={cell - 3} flat />
                    {!!mark && (
                      <View style={{ position: 'absolute', right: -6, bottom: -6 }}>
                        <Stamp size={30} seed={mark.seed} day={mark.day} month={mark.month} ring={ring} backing />
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={[styles.empty1, { width: cell - 5, height: cell - 5, borderRadius: (cell - 5) / 2 }]} />
                )}
              </View>
            );
          })}
        </View>
        {data.dishes.length > 0 && (
          <View style={styles.dishList}>
            {data.dishes.map((d) => (
              <Text key={d.dow} style={styles.dishLine} numberOfLines={1} maxFontSizeMultiplier={1}>
                <Text style={styles.dishDow}>{d.dow}  </Text>
                {d.title}
              </Text>
            ))}
            {data.moreDishes > 0 && <Text style={[styles.dishLine, { color: BUTTER_INK }]} maxFontSizeMultiplier={1}>{`+${data.moreDishes} more`}</Text>}
          </View>
        )}
        {!!data.rescuedLine && (
          <View style={styles.smallRow}>
            <Text style={styles.smallBig} maxFontSizeMultiplier={1}>{data.rescuedLine.split(' ')[0]}</Text>
            <Text style={styles.smallText} maxFontSizeMultiplier={1}>{data.rescuedLine.split(' ').slice(1).join(' ')}</Text>
          </View>
        )}
        {data.stamps.map((s) => (
          <View key={s.id} style={styles.smallRow}>
            <MilestoneStamp id={s.id as MilestoneId} size={34} />
            <Text style={styles.smallText} maxFontSizeMultiplier={1}>{`New stamp: ${s.title}`}</Text>
          </View>
        ))}
        {data.moreStamps > 0 && <Text style={styles.smallText} maxFontSizeMultiplier={1}>{`+${data.moreStamps} more new stamps`}</Text>}
      </View>
      <Brand onButter />
    </Frame>
  );
});

const styles = StyleSheet.create({
  milestoneTitle: { ...type.xxl, fontSize: 42, lineHeight: 44, color: color.ink, textAlign: 'center', alignSelf: 'stretch', marginTop: 0 },
  milestoneDate: { ...type.bodyBold, fontSize: 19, lineHeight: 24, color: color.ink, textAlign: 'center', alignSelf: 'stretch' },
  earners: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  earnersMore: { ...type.bodyBold, fontSize: 18, color: color.ink, marginLeft: 2 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, marginHorizontal: -10 },
  weekLetter: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: BUTTER_INK },
  dishList: { marginTop: 18, gap: 1 },
  dishLine: { fontSize: 18, lineHeight: 26, fontWeight: '600', color: color.ink },
  dishDow: { fontWeight: '800', color: BUTTER_INK },
  smallRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 36 },
  smallBig: { ...type.xxl, fontSize: 28, lineHeight: 32, color: color.ink },
  smallText: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.ink },
  card: { width: CARD.width, height: CARD.height, backgroundColor: color.butter, overflow: 'hidden' },
  /** Between the two safe lines. */
  body: { position: 'absolute', top: SAFE_TOP, left: SIDE, right: SIDE },
  noPhoto: { backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.3, color: BUTTER_INK, marginBottom: 2 },
  huge: { ...type.xxl, color: color.ink },
  dishes: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 16, justifyContent: 'space-between' },
  dishStamp: { position: 'absolute', right: -8, bottom: -6 },
  empty: { color: color.ink, marginTop: 24 },
  title: { ...type.xxl, fontSize: 48, lineHeight: 50, color: color.ink },
  calendar: { marginTop: 14, backgroundColor: color.paper, borderRadius: 24, paddingHorizontal: 12, paddingVertical: 10, alignSelf: 'stretch', boxShadow: '0px 12px 26px -14px rgba(60,30,0,0.5)' },
  week: { flexDirection: 'row' },
  dayName: { textAlign: 'center', fontSize: 11, lineHeight: 18, fontWeight: '700', color: color.ink2 },
  cell: { height: 36, alignItems: 'center', justifyContent: 'center' },
  empty1: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.2, borderStyle: 'dashed', borderColor: 'rgba(140,135,125,0.55)', alignItems: 'center', justifyContent: 'center' },
  emptyDay: { fontSize: 10, fontWeight: '600', color: color.ink3 },
  half: { position: 'absolute', left: 0, right: 0, height: 300, overflow: 'hidden', backgroundColor: color.butter },
  chip: { position: 'absolute', overflow: 'hidden', height: 28, lineHeight: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: color.paper, color: color.ink, fontSize: 14, fontWeight: '700' },
  band: { position: 'absolute', top: 300, left: 0, right: 0, height: 80, backgroundColor: color.butter, justifyContent: 'center', paddingHorizontal: SIDE, overflow: 'hidden' },
  headline: { ...type.l, fontSize: 34, lineHeight: 36, color: color.ink },
  rescueStamp: { position: 'absolute', right: 14, top: 4 },
  cornerStamp: { position: 'absolute', right: 16, top: SAFE_TOP + 6 },
  dinnerBand: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 340, backgroundColor: color.butter, paddingHorizontal: SIDE, paddingTop: 16, overflow: 'hidden' },
  dishName: { ...type.l, fontSize: 32, lineHeight: 34, color: color.ink },
  byline: { color: color.ink, marginTop: 4 },
  brand: { position: 'absolute', left: SIDE, right: SIDE, top: SAFE_BOTTOM - 40, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandPill: { left: SIDE - 10, right: SIDE - 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: color.paper },
  wordmark: { ...type.l, fontSize: 30, lineHeight: 34, color: color.ink },
  tagline: { color: BUTTER_INK, fontWeight: '600' },
});
