/**
 * 24: the paywall. Prices and the trial come from the store (lib/purchases loadOffer), dates are real, and
 * it lists only what Pro really unlocks today. "Not now" and the close button always work.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { askReminderPermission, reminderPermission, type ReminderPermission } from '../../../lib/dinnerReminders';
import { addDays, shortDate } from '../../../lib/firstWeek';
import { haptics } from '../../../lib/haptics';
import { loadOffer, PurchaseCancelled, purchase, PURCHASES_ARE_MOCK, restore, TERMS_URL, type Offer, type PlanId } from '../../../lib/purchases';
import { scheduleTrialReminder } from '../../../lib/trialReminder';
import { FREE_LIMITS, useStore } from '../../../state/store';
import { color, type } from '../../../theme/brio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Grain } from '../../brio';
import { smallHead, useCompact } from '../../brio/compact';
import { Text } from '../../Text';
import { RiseText } from '../motion';

type Props = {
  name: string;
  /** Closes it: "Not now", the close button, and a restored purchase. */
  onDone: () => void;
  /** A purchase went through (default: the same as onDone). */
  onBought?: (trialEndsAt: string | null) => void;
  /** Why it opened (a free limit), when that is more useful than the plain title. */
  title?: string;
  subtitle?: string;
  /** A sheet on the iPhone: already under the clock. */
  sheet?: boolean;
};

export function Paywall({ name, onDone, onBought, title, subtitle, sheet }: Props) {
  const { pro, setPro } = useStore();
  /** undefined while asking the store, null when it can't be reached. */
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [picked, setPicked] = useState<PlanId>('yearly');
  const [notify, setNotify] = useState<ReminderPermission>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [today] = useState(() => new Date());
  const compact = useCompact();
  const insets = useSafeAreaInsets();

  const load = useCallback(() => {
    setOffer(undefined);
    void loadOffer().then(setOffer);
  }, []);
  useEffect(() => {
    void loadOffer().then(setOffer);
    const check = () => void reminderPermission().then(setNotify);
    check();
    // They may have been to Settings to switch notifications on or off.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  const id: PlanId = offer?.[picked] ? picked : offer?.yearly ? 'yearly' : 'monthly';
  const plan = offer?.[id];
  const trial = plan?.trialDays ?? 0;
  const every = id === 'yearly' ? 'year' : 'month';
  const remindDay = Math.max(1, trial - 2);
  const off = !!notify && notify !== 'granted';
  const remindMe = async () => {
    haptics.select();
    if (await askReminderPermission()) setNotify('granted');
    // iPhone only asks once: after a no, it has to be switched on in Settings.
    else if (Platform.OS !== 'web') void Linking.openSettings();
  };

  const bought = (trialEndsAt: string | null) => (onBought ? onBought(trialEndsAt) : onDone());
  const buy = async () => {
    if (!plan) return;
    setBusy(true);
    setNote('');
    try {
      const ent = await purchase(id);
      setPro(ent);
      haptics.success();
      // The promised reminder: asks for notifications now if they haven't been asked.
      if (ent.trialEndsAt && (await scheduleTrialReminder(ent.trialEndsAt)) !== 'scheduled') {
        Alert.alert('No reminder', `Notifications are off, so we can’t remind you. Your trial ends ${shortDate(new Date(ent.trialEndsAt))}.`, [
          { text: 'OK', onPress: () => bought(ent.trialEndsAt ?? null) },
        ]);
        if (process.env.EXPO_OS !== 'web') return;
      }
      bought(ent.trialEndsAt ?? null);
    } catch (e) {
      if (!(e instanceof PurchaseCancelled)) setNote('Purchase failed. You weren’t charged.');
    } finally {
      setBusy(false);
    }
  };
  const onRestore = async () => {
    setBusy(true);
    setNote('Checking…');
    try {
      const ent = await restore(pro);
      if (ent) {
        setPro(ent);
        haptics.success();
        onDone();
        return;
      }
      setNote('Nothing to restore.');
    } catch {
      setNote('Can’t reach the App Store.');
    } finally {
      setBusy(false);
    }
  };

  const link = (label: string, onPress: () => void, testID?: string) => (
    <Pressable onPress={onPress} hitSlop={10} disabled={busy} accessibilityRole="button" testID={testID}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );

  // On the iPhone the paywall opens as a sheet, already under the clock.
  const top = sheet ? 10 : insets.top;
  return (
    <View style={{ flex: 1, backgroundColor: color.paper }} testID="paywall">
      {/* The butter band reaches up behind the clock, like on Today. */}
      <View style={[styles.band, { paddingTop: top + 8 }]}>
        <Grain />
        <View style={styles.closeRow}>
          <Pressable
            onPress={() => {
              haptics.select();
              onDone();
            }}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close, keep the free version"
            testID="paywall-close"
          >
            <Svg width={14} height={14} viewBox="0 0 14 14">
              <Path d="m2 2 10 10M12 2 2 12" stroke={color.ink} strokeWidth={2.4} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </View>
        <RiseText style={[type.xl, styles.title, compact && smallHead]}>{title ?? (name ? `${name}, your kitchen is ready.` : 'Your kitchen is ready.')}</RiseText>
        {!!subtitle && <Text style={[type.callout, styles.lede]}>{subtitle}</Text>}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
        <View style={[styles.timeline, compact && { marginTop: 10 }]}>
          <Step first last={!trial} dot={<Icon name="check" />} tint={color.butter} when="Today" text="everything unlocked." />
          {trial > 0 && (
            <>
              {/* Notifications off: the same promise, and tapping it turns them on. */}
              <Step dot={<Icon name="bell" />} tint={color.ink} when={shortDate(addDays(today, remindDay))}>
                <Text
                  style={off ? styles.remind : undefined}
                  onPress={off ? remindMe : undefined}
                  accessibilityRole={off ? 'link' : undefined}
                  testID={off ? 'paywall-remind' : undefined}
                >
                  we remind you before your trial ends
                </Text>
              </Step>
              <Step last dot={<Icon name="card" />} tint={color.fill} when={shortDate(addDays(today, trial))} text={`your ${every} starts. Cancel before and pay nothing.`} />
            </>
          )}
        </View>
        {!trial && <Text style={[type.body, styles.sub]}>{`Free has ${FREE_LIMITS.imports} saved recipes. Pro has no limit.`}</Text>}
        {/* The prices sit right under the timeline, in view when the button is pressed. */}
        {offer === undefined && <ActivityIndicator style={styles.wait} color={color.ink} />}
        {offer === null && <Text style={[type.body, styles.sub, styles.offline]}>We can’t reach the App Store, so we can’t show prices right now.</Text>}
        {offer && (
          <View style={styles.plans} accessibilityRole="radiogroup">
            {(['yearly', 'monthly'] as const).map((p) => {
              const it = offer[p];
              if (!it) return null;
              const on = p === id;
              const title = p === 'yearly' ? 'Yearly' : 'Monthly';
              const price = `${it.price} a ${p === 'yearly' ? 'year' : 'month'}`;
              const small = it.perWeek ? `${it.perWeek} a week` : 'Cancel anytime';
              return (
                <Pressable
                  key={p}
                  onPress={() => {
                    haptics.select();
                    setPicked(p);
                  }}
                  style={[styles.plan, on && styles.on]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${title}, ${price}${it.trialDays ? `, ${it.trialDays} days free` : ''}`}
                  testID={`paywall-${p}`}
                >
                  {it.trialDays > 0 && (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{`${it.trialDays} days free`}</Text>
                    </View>
                  )}
                  <Text style={[type.s, styles.planName]}>{title}</Text>
                  <Text style={[type.callout, styles.bold]} numberOfLines={1} adjustsFontSizeToFit>
                    {price}
                  </Text>
                  <Text style={[type.footnote, styles.mute]}>{small}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {!!plan && <Text style={styles.renews}>{`Renews every ${every} until cancelled.`}</Text>}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 6, 16) }]}>
        <View>
          {offer === null ? (
            <Button label="Try again" onPress={load} />
          ) : (
            <Button
              label={!plan ? 'Loading prices…' : trial === 7 ? 'Start my free week' : trial ? `Start my ${trial} free days` : `Subscribe for ${plan.price} a ${every}`}
              disabled={!plan || busy}
              onPress={buy}
              testID="paywall-buy"
            />
          )}
          {!!note && (
            <Text style={[type.footnote, styles.note]} accessibilityLiveRegion="polite">
              {note}
            </Text>
          )}
          <Pressable
            onPress={() => {
              haptics.select();
              onDone();
            }}
            hitSlop={8}
            style={styles.notNow}
            accessibilityRole="button"
            testID="paywall-not-now"
          >
            <Text style={[type.callout, styles.bold]}>Not now, keep the free version</Text>
          </Pressable>
          <View style={styles.links}>
            {link('Restore purchase', onRestore, 'paywall-restore')}
            {link('Terms', () => void Linking.openURL(TERMS_URL).catch(() => setNote('Couldn’t open the link.')))}
            {link('Privacy', () => router.push('/privacy'))}
          </View>
          {PURCHASES_ARE_MOCK && <Text style={styles.test}>Test mode: no real payment.</Text>}
        </View>
      </View>
    </View>
  );
}

function Icon({ name }: { name: 'check' | 'bell' | 'card' }) {
  return (
    <Svg width={14} height={16} viewBox="0 0 14 16" fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
      {name === 'check' && <Path d="m3 8.3 2.6 2.6L11 5.5" stroke={color.ink} />}
      {name === 'bell' && <Path d="M7 1.5a4 4 0 0 0-4 4v3.5L1.5 11.5h11L11 9V5.5a4 4 0 0 0-4-4ZM5.5 14h3" stroke={color.butter} />}
      {name === 'card' && (
        <>
          <Rect x={1.5} y={3.5} width={11} height={10} rx={2} stroke={color.ink} />
          <Path d="M1.5 7h11" stroke={color.ink} />
        </>
      )}
    </Svg>
  );
}

/** One line of the timeline: "Fri 25 Dec: we remind you." */
function Step({
  dot,
  tint,
  when,
  text,
  first,
  last,
  children,
}: {
  dot: React.ReactNode;
  tint: string;
  when: string;
  text?: string;
  first?: boolean;
  last?: boolean;
  children?: React.ReactNode;
}) {
  const compact = useCompact();
  return (
    <View style={[styles.step, !last && styles.stepGap, !last && compact && styles.stepGapTight]}>
      {!last && <View style={[styles.rail, { backgroundColor: first ? color.butter : color.line }]} />}
      <View style={[styles.dot, { backgroundColor: tint }]}>{dot}</View>
      <Text style={styles.stepText}>
        <Text style={styles.stepWhen}>{`${when}: `}</Text>
        {text}
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    backgroundColor: color.butter,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  closeRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  lede: { color: color.butterInk, marginTop: 8 },
  // The timeline, the prices and the renewal line stay together; spare room goes above and below them.
  body: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 0 },
  sub: { color: color.ink2, marginTop: 8 },
  timeline: { marginTop: 22 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 30,
    paddingLeft: 42,
  },
  stepGap: { marginBottom: 16 },
  rail: {
    position: 'absolute',
    left: 13,
    top: '50%',
    bottom: -32,
    width: 4,
    borderRadius: 2,
  },
  dot: {
    position: 'absolute',
    left: 0,
    top: '50%',
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, fontSize: 16, lineHeight: 21 },
  stepWhen: { fontWeight: '700' },
  remind: { textDecorationLine: 'underline', fontWeight: '600' },
  offline: { marginBottom: 12, textAlign: 'center' },
  wait: { marginBottom: 16 },
  stepGapTight: { marginBottom: 8 },
  plans: { flexDirection: 'row', gap: 10, marginTop: 26 },
  // A real border (not an inset shadow, which is painted over the pill): the pill sits on top of it.
  plan: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: color.fill,
  },
  on: { backgroundColor: color.paper, borderColor: color.ink },
  tag: {
    position: 'absolute',
    zIndex: 2,
    top: -13,
    left: 10,
    height: 22,
    paddingHorizontal: 9,
    borderRadius: 11,
    backgroundColor: color.butter,
    justifyContent: 'center',
  },
  tagText: { ...type.caption, fontWeight: '700' },
  planName: { marginTop: 4, marginBottom: 2 },
  bold: { fontWeight: '700' },
  mute: { color: color.ink2 },
  renews: {
    ...type.caption,
    fontWeight: '400',
    color: color.ink3,
    textAlign: 'center',
    marginTop: 12,
  },
  note: { color: color.ink2, textAlign: 'center', marginTop: 8 },
  notNow: { alignSelf: 'center', marginTop: 14 },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 12,
  },
  link: { ...type.caption, color: color.ink3 },
  test: {
    ...type.caption,
    fontWeight: '400',
    color: color.ink3,
    textAlign: 'center',
    marginTop: 6,
  },
});
