import { router } from 'expo-router';
import { Children, Fragment, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Icon, type IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { PressableScale } from '../components/ui/PressableScale';
import { useToast } from '../components/ui/Toast';
import { Segmented } from '../components/ui';
import { goalsOn, type Units } from '../data/mock';
import { AVOID, HOW_EAT, picked } from '../lib/answers';
import { showPaywall, useProGate } from '../lib/pro';
import { MANAGE_SUBSCRIPTIONS_URL } from '../lib/purchases';
import { showTime } from '../lib/showTime';
import { noWidow } from '../lib/text';
import { useStore } from '../state/store';
import { box, radii, roles, useTheme } from '../theme';

/**
 * Settings (Round 6): iOS grouped lists. Pro, then Kitchen, Notifications, Diet and About, each a white card with thin lines
 * between 52pt rows; a value sits on the right in grey.  Opened from your initial on the Wall.
 */
export default function Settings() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { units, setUnits, pro, profile, setProfile, goals, setGoals, hidden } = useStore();
  const reminder = profile.reminder ?? { enabled: false, time: '18:00' };
  const { isPro, trialDaysLeft, offerPro } = useProGate();
  const toggle = (value: boolean, onValueChange: (on: boolean) => void, label: string, testID: string) => (
    <Switch value={value} onValueChange={onValueChange} trackColor={{ true: roles.success, false: roles.empty }} thumbColor={roles.surface} ios_backgroundColor={roles.empty} accessibilityLabel={label} testID={testID} />
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <PageHeader title="Settings" />
      <ScrollView style={{ marginBottom: insets.bottom }} contentContainerStyle={{ padding: t.layout.screen, paddingTop: 8, paddingBottom: 48 }}>
        {/* Pro is offered only after your first "Dinner's served". */}
        {(isPro || offerPro) && (
          <Group>
            {isPro ? (
              <Row
                icon="crown"
                label="Pro"
                value={trialDaysLeft !== null && trialDaysLeft >= 0 ? `Trial, ${trialDaysLeft} ${trialDaysLeft === 1 ? 'day' : 'days'} left` : `${pro?.plan === 'yearly' ? 'Yearly' : 'Monthly'}`}
                valueTestID="pro-status"
                onPress={() => Linking.openURL(MANAGE_SUBSCRIPTIONS_URL).catch(() => toast({ message: 'Couldn’t open the link', tone: 'warning' }))}
                accessibilityLabel="Manage your Pro subscription"
              />
            ) : (
              <Row icon="crown" label="Upgrade to Pro" onPress={() => showPaywall('settings')} />
            )}
          </Group>
        )}

        <Group title="Kitchen" footer="Saves you never cook slowly gather dust; cooking one wipes it clean. Sounds are soft ticks and celebrations. They follow the silent switch.">
          <Row label="Units">
            <Segmented label="Units" value={units} onChange={(u: Units) => setUnits(u)} options={[{ label: 'Metric', value: 'metric' }, { label: 'US', value: 'us' }]} />
          </Row>
          <Row label="Dusty saves">{toggle(profile.dusty !== false, (on) => setProfile({ dusty: on }), 'Dusty saves', 'dusty-switch')}</Row>
          <Row label="Sounds">{toggle(profile.sounds !== false, (on) => setProfile({ sounds: on }), 'Sounds', 'sounds-switch')}</Row>
          {/* Pro: daily protein and calorie goals on Profile. */}
          {isPro && <Row label="Daily goals">{toggle(goalsOn(goals), (on) => setGoals({ ...goals, on }), 'Daily goals', 'goals-switch')}</Row>}
        </Group>

        <Group title="Notifications" footer={noWidow('One idea on the nights you cook.')}>
          {/* The time and tone are set in one place: the Reminder screen. */}
          <Row label="Daily dinner idea" value={reminder.enabled ? showTime(reminder.time) : 'Off'} valueTestID="reminder-value" onPress={() => router.push('/reminder')} accessibilityLabel={`Daily dinner idea, ${reminder.enabled ? showTime(reminder.time) : 'off'}`} testID="reminder-row" />
        </Group>

        {/* Your diet from onboarding: Home and every pick only show recipes that fit it. */}
        {/* Changed in one place, with the rest of your week. */}
        <Group title="Diet" footer={profile.diets.length ? 'Only recipes that fit are shown.' : 'No preference: every recipe is shown.'}>
          <Row label="Diet" value={picked(HOW_EAT, profile.diets) || 'Everything'} onPress={() => router.push('/your-week')} testID="diet-setting" />
          <Row label="Avoid" value={picked(AVOID, profile.diets) || 'Nothing'} onPress={() => router.push('/your-week')} testID="avoid-setting" />
        </Group>

        {hidden.length > 0 && (
          <Group title="Recipes">
            <Row label="Hidden recipes" value={String(hidden.length)} onPress={() => router.push('/hidden-recipes')} testID="hidden-row" />
          </Group>
        )}

        <Group title="About">
          <Row label="Privacy" onPress={() => router.push('/privacy')} />
          <Row label="Photo credits" onPress={() => router.push('/photo-credits')} testID="photo-credits-row" />
        </Group>
      </ScrollView>
    </View>
  );
}

/** One group: a small title, a white card with thin lines between its rows, and a note under it. */
function Group({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const t = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title && (
        <Text style={[t.type.footnote, styles.groupTitle, { color: t.c.ink2 }]} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer && <Text style={[t.type.footnote, styles.groupFooter, { color: t.c.ink2 }]}>{footer}</Text>}
    </View>
  );
}

/** A 52pt row: an optional icon, the name, then a grey value and a chevron (when it opens something), or a control. */
function Row({ icon, label, value, valueTestID, onPress, onLongPress, accessibilityLabel, testID, children }: { icon?: IconName; label: string; value?: string; valueTestID?: string; onPress?: () => void; onLongPress?: () => void; accessibilityLabel?: string; testID?: string; children?: ReactNode }) {
  const t = useTheme();
  const inside = (
    <>
      {icon && <Icon name={icon} size={18} color={t.c.ink} />}
      <Text style={[t.type.body, { color: t.c.ink, flex: 1 }]} numberOfLines={1}>
        {label}
      </Text>
      {value !== undefined && (
        <Text style={[t.type.body, styles.value, { color: t.c.ink2 }]} numberOfLines={1} testID={valueTestID}>
          {value}
        </Text>
      )}
      {children}
      {onPress && <Icon name="chevronRight" size={14} color={t.c.ink3} weight="semibold" />}
    </>
  );
  return onPress ? (
    <PressableScale onPress={onPress} onLongPress={onLongPress} delayLongPress={1500} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (value ? `${label}, ${value}` : label)} style={styles.row} testID={testID}>
      {inside}
    </PressableScale>
  ) : (
    <View style={styles.row} testID={testID}>
      {inside}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: 24 },
  groupTitle: { paddingHorizontal: 16, marginBottom: 8 },
  groupFooter: { paddingHorizontal: 16, marginTop: 8 },
  card: { ...box, borderRadius: radii.input, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: roles.hairline, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, paddingVertical: 8 },
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
});
