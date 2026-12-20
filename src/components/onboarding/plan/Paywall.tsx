/**
 * 24: the paywall. Prices and the trial come from the store (lib/purchases loadOffer), dates are real, and
 * it lists only what Pro really unlocks today. "Not now" and the close button always work.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { askReminderPermission, reminderPermission, type ReminderPermission } from '../../../lib/dinnerReminders';
import { addDays, shortDate } from '../../../lib/firstWeek';
import { haptics } from '../../../lib/haptics';
import { loadOffer, PurchaseCancelled, purchase, PURCHASES_ARE_MOCK, restore, TERMS_URL, type Offer, type PlanId } from '../../../lib/purchases';
import { scheduleTrialReminder } from '../../../lib/trialReminder';
import { FREE_LIMITS, useStore } from '../../../state/store';
import { color, type } from '../../../theme/brio';
import { Button, Screen } from '../../brio';
import { smallHead, useCompact } from '../../brio/compact';
import { Text } from '../../Text';

export function Paywall({ name, onDone }: { name: string; onDone: () => void }) {
  const { pro, setPro } = useStore();
  /** undefined while asking the store, null when it can't be reached. */
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [picked, setPicked] = useState<PlanId>('yearly');
  const [notify, setNotify] = useState<ReminderPermission>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [today] = useState(() => new Date());
  const compact = useCompact();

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
  const remindText = off ? 'Notifications are off, so we can’t remind you.' : 'We send you a reminder that the trial ends soon.';
  const remindMe = async () => {
    haptics.select();
    if (await askReminderPermission()) setNotify('granted');
    // iPhone only asks once: after a no, it has to be switched on in Settings.
    else if (Platform.OS !== 'web') void Linking.openSettings();
  };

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
        Alert.alert('No reminder', `Notifications are off, so we can’t remind you. Your trial ends ${shortDate(new Date(ent.trialEndsAt))}.`, [{ text: 'OK', onPress: onDone }]);
        if (process.env.EXPO_OS !== 'web') return;
      }
      onDone();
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

  // On a small screen the prices sit with the button, so they're never below the fold.
  const prices = (
    <>
      {offer && (
        <View style={[styles.plans, compact && styles.plansInFooter]} accessibilityRole="radiogroup">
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
                style={[styles.plan, compact && styles.planTight, on && styles.on]}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${title}, ${price}${it.trialDays ? `, ${it.trialDays} days free` : ''}`}
                testID={`paywall-${p}`}>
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
      {!!plan && <Text style={styles.renews}>{`Renews every ${every} until you cancel, in your iPhone’s Settings.`}</Text>}
    </>
  );

  return (
    <Screen
      header={
        <Pressable
          onPress={() => {
            haptics.select();
            onDone();
          }}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Close, keep the free version"
          testID="paywall-close">
          <Svg width={14} height={14} viewBox="0 0 14 14">
            <Path d="m2 2 10 10M12 2 2 12" stroke={color.ink} strokeWidth={2.4} strokeLinecap="round" />
          </Svg>
        </Pressable>
      }
      footer={
        <View>
          {compact && prices}
          {offer === null ? (
            <Button label="Try again" onPress={load} />
          ) : (
            <Button label={!plan ? 'Loading prices…' : trial === 7 ? 'Start my free week' : trial ? `Start my ${trial} free days` : `Subscribe for ${plan.price} a ${every}`} disabled={!plan || busy} onPress={buy} testID="paywall-buy" />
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
            testID="paywall-not-now">
            <Text style={[type.callout, styles.bold]}>Not now, keep the free version</Text>
          </Pressable>
          <View style={styles.links}>
            {link('Restore purchase', onRestore, 'paywall-restore')}
            {link('Terms', () => void Linking.openURL(TERMS_URL).catch(() => setNote('Couldn’t open the link.')))}
            {link('Privacy', () => router.push('/privacy'))}
          </View>
          {PURCHASES_ARE_MOCK && <Text style={styles.test}>Test mode: no real payment is made.</Text>}
        </View>
      }>
      <Text style={[type.xl, styles.title, compact && smallHead]} accessibilityRole="header">
        {name ? `${name}, your kitchen is ready.` : 'Your kitchen is ready.'}
      </Text>
      {/* On a small screen the free days are already on the price card and the button. */}
      {!(compact && trial) && (
        <Text style={[type.body, styles.sub]}>
          {trial ? `Try everything free for ${trial} days. Here’s exactly how it works:` : `Free includes ${FREE_LIMITS.imports} saved recipes. Pro takes the limits off.`}
        </Text>
      )}
      <View style={[styles.timeline, compact && { marginTop: 14 }]}>
        <Step first last={!trial} dot={<Icon name="check" />} tint={color.butter} title="Today" text={`Everything unlocked: unlimited recipe saves, and as many of your own recipes as you like.`} />
        {trial > 0 && (
          <>
            <Step dot={<Icon name="bell" />} tint={color.ink} title={`Day ${remindDay} · ${shortDate(addDays(today, remindDay))}`} text={remindText}>
              {off && (
                <Pressable onPress={remindMe} hitSlop={8} style={styles.remind} accessibilityRole="button" testID="paywall-remind">
                  <Text style={styles.remindText}>Remind me</Text>
                </Pressable>
              )}
            </Step>
            <Step
              last
              dot={<Icon name="card" />}
              tint={color.fill}
              title={`Day ${trial} · ${shortDate(addDays(today, trial))}`}
              text={`Your ${every} starts. Cancel any time before and you pay nothing.`}
            />
          </>
        )}
      </View>
      {offer === undefined && <ActivityIndicator style={styles.wait} color={color.ink} />}
      {offer === null && <Text style={[type.body, styles.sub]}>We can’t reach the App Store, so we can’t show prices right now.</Text>}
      {!compact && prices}
    </Screen>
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

function Step({ dot, tint, title, text, first, last, children }: { dot: React.ReactNode; tint: string; title: string; text: string; first?: boolean; last?: boolean; children?: React.ReactNode }) {
  return (
    <View style={styles.step}>
      {!last && <View style={[styles.rail, { backgroundColor: first ? color.butter : color.line }]} />}
      <View style={[styles.dot, { backgroundColor: tint }]}>{dot}</View>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.stepText}>{text}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  close: { alignSelf: 'flex-end', width: 40, height: 40, borderRadius: 20, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 4 },
  sub: { color: color.ink2, marginTop: 8 },
  timeline: { marginTop: 22 },
  step: { paddingLeft: 40, paddingBottom: 14 },
  rail: { position: 'absolute', left: 13, top: 28, bottom: -2, width: 4, borderRadius: 2 },
  dot: { position: 'absolute', left: 0, top: 0, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { ...type.bodyBold, fontSize: 16, lineHeight: 20 },
  stepText: { fontSize: 14, lineHeight: 19, color: color.ink2 },
  remind: { alignSelf: 'flex-start', marginTop: 8, height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 2, borderColor: color.ink, justifyContent: 'center' },
  remindText: { ...type.footnote, fontWeight: '700' },
  wait: { marginTop: 24 },
  plans: { flexDirection: 'row', gap: 10, marginTop: 14 },
  plan: { flex: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.fill },
  plansInFooter: { marginTop: 8 },
  planTight: { paddingVertical: 6, paddingHorizontal: 12 },
  on: { backgroundColor: color.paper, boxShadow: 'inset 0px 0px 0px 2.5px #000' },
  tag: { position: 'absolute', top: -10, left: 12, height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: color.butter, justifyContent: 'center' },
  tagText: { ...type.caption, fontWeight: '700' },
  planName: { marginTop: 4, marginBottom: 2 },
  bold: { fontWeight: '700' },
  mute: { color: color.ink2 },
  renews: { ...type.caption, fontWeight: '400', color: color.ink3, textAlign: 'center', marginTop: 8, marginBottom: 6 },
  note: { color: color.ink2, textAlign: 'center', marginTop: 8 },
  notNow: { alignSelf: 'center', marginTop: 14 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 12 },
  link: { ...type.caption, color: color.ink3 },
  test: { ...type.caption, fontWeight: '400', color: color.ink3, textAlign: 'center', marginTop: 6 },
});
