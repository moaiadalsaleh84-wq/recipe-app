/**
 * Share (Phase 2): a small preview of the card first, then the phone's share sheet. From the Wall: "Saved vs Cooked"
 * and "This month". From the finish screen (`date`): the Rescue card (when the dinner was a save that gathered dust)
 * and the Stamp card. Everything on a card is real.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip } from '../components/brio';
import { Icon } from '../components/Icon';
import { CARD, MilestoneCard, MonthCard, RecapCard, RescueCard, SavedCard, StampCard } from '../components/share/ShareCard';
import { dishLook } from '../components/share/look';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { canShare, shareCard } from '../lib/captureCard';
import { haptics } from '../lib/haptics';
import { savedOn } from '../lib/dust';
import { milestone, type MilestoneId } from '../lib/milestones';
import { milestoneCard, monthCard, recapCard, rescueCard, savedVsCooked, stampCard } from '../lib/shareCards';
import { useMilestones } from '../lib/useMilestones';
import { useRecap } from '../lib/useRecap';
import { weekLabel } from '../lib/weeklyRecap';
import { useSavedDinners } from '../lib/tonightPick';
import { useDust } from '../lib/useDust';
import { useStore } from '../state/store';
import { color, type } from '../theme/brio';

type Which = 'saved' | 'month' | 'rescue' | 'stamp' | 'milestone' | 'recap';
const TITLES: Record<Which, string> = { saved: 'Saved vs cooked', month: 'This month', rescue: 'Rescued', stamp: 'My dinner', milestone: 'Stamp', recap: 'My week' };

export default function ShareCardScreen() {
  const { date, stamp, week } = useLocalSearchParams<{ date?: string; stamp?: string; week?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();
  const { profile, cooked, getRecipe, savedAt } = useStore();
  const { saves } = useSavedDinners();
  const dust = useDust();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);

  const entry = date ? cooked.find((c) => c.date === date) : undefined;
  const recipe = getRecipe(entry?.recipeId);
  const days = entry && recipe ? dust.rescue(recipe, entry.date) : null;
  const ms = useMilestones();
  const earnedAt = stamp ? ms.earned[stamp] : undefined;
  const rc = useRecap(week);
  const options: Which[] = stamp && earnedAt ? ['milestone'] : week ? ['recap'] : entry ? (days !== null ? ['rescue', 'stamp'] : ['stamp']) : ['saved', 'month'];
  const [picked, setPicked] = useState<Which>(options[0]);
  const which = options.includes(picked) ? picked : options[0];
  const now = useMemo(() => new Date(), []);

  const data = useMemo(() => {
    const cookedIds = new Set(cooked.map((c) => c.recipeId));
    const dishes = saves.map((r) => ({ id: r.id, cooked: cookedIds.has(r.id), stage: (dust.info(r)?.stage ?? 0) as 0 | 1 | 2 | 3, entry: cooked.find((c) => c.recipeId === r.id) }));
    const looks = Object.fromEntries(saves.map((r) => [r.id, dishLook(r, cooked.find((c) => c.recipeId === r.id))]));
    return { saved: savedVsCooked({ saved: saves.length, cooked: cooked.length, name: profile.name, now, dishes }), looks, month: monthCard({ cooked, month: now, name: profile.name }) };
  }, [saves, cooked, profile.name, now, dust]);

  // Fits the phone: as big as the space between the top bar and the button allows.
  const room = { w: Math.min(width, 500) - 48, h: height - insets.top - insets.bottom - 64 - (options.length > 1 ? 52 : 0) - 96 };
  const scale = Math.max(0.3, Math.min(room.w / CARD.width, room.h / CARD.height));
  const title = entry ? (recipe?.title ?? entry.title ?? '') : '';

  const share = async () => {
    haptics.tap();
    setBusy(true);
    try {
      if (!(await canShare())) toast({ message: 'Sharing works on your phone', haptic: false });
      else await shareCard(card);
    } catch {
      toast({ message: 'Couldn’t share that', tone: 'warning' });
    }
    setBusy(false);
  };

  return (
    <View style={[styles.page, { paddingTop: Math.max(insets.top, 12) + 6, paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
      <View style={styles.top}>
        <Text style={[type.m, styles.title]} accessibilityRole="header">Share</Text>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityRole="button" accessibilityLabel="Close" testID="share-close">
          <Icon name="close" size={16} color={color.ink} weight="bold" />
        </Pressable>
      </View>
      {options.length > 1 && (
        <View style={styles.chips}>
          {options.map((o) => (
            <View key={o} testID={`share-chip-${o}`}>
              <Chip label={TITLES[o]} selected={which === o} onPress={() => setPicked(o)} />
            </View>
          ))}
        </View>
      )}
      <View style={styles.stage}>
        <View style={{ width: CARD.width * scale, height: CARD.height * scale, borderRadius: 18 * scale, overflow: 'hidden', boxShadow: '0px 14px 30px -14px rgba(60,30,0,0.5)' }}>
          <View style={{ width: CARD.width, height: CARD.height, transformOrigin: 'top left', transform: [{ scale }] }}>
            {which === 'saved' && <SavedCard ref={card} data={data.saved} looks={data.looks} />}
            {which === 'month' && <MonthCard ref={card} data={data.month} />}
            {which === 'milestone' && !!earnedAt && <MilestoneCard ref={card} id={stamp as MilestoneId} data={milestoneCard({ title: milestone(stamp as MilestoneId).title, how: milestone(stamp as MilestoneId).how, date: earnedAt, name: profile.name })} />}
            {which === 'recap' && <RecapCard ref={card} stamps={rc.recap.stamps} data={recapCard({ dinners: rc.recap.dinners, rescued: rc.recap.rescued, stamps: rc.recap.stamps.length, label: weekLabel(rc.recap.week), name: profile.name })} />}
            {which === 'rescue' && !!entry && days !== null && <RescueCard ref={card} data={rescueCard({ days, title, date: entry.date, saved: (recipe && savedOn(recipe, savedAt)) || entry.date, name: profile.name })} look={dishLook(recipe, entry)} entry={entry} />}
            {which === 'stamp' && !!entry && <StampCard ref={card} data={stampCard({ title, date: entry.date, name: profile.name })} look={dishLook(recipe, entry)} entry={entry} />}
          </View>
        </View>
      </View>
      <Button label="Share" onPress={() => void share()} disabled={busy} testID="share-go" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', gap: 8, marginTop: 8, justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
});
