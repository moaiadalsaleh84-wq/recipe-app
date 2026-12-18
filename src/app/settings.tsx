import { router } from 'expo-router';
import { Children, Fragment, type ReactNode } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '../components/Text';
import { Icon, type IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { PressableScale } from '../components/ui/PressableScale';
import { useToast } from '../components/ui/Toast';
import { Chip, Segmented } from '../components/ui';
import { goalsOn, type Units } from '../data/mock';
import { DEFAULT_FOX_NAME, dietOptions, timeLabel } from '../data/onboarding';
import { askReminderPermission } from '../lib/dinnerReminders';
import { showPaywall, useProGate } from '../lib/pro';
import { MANAGE_SUBSCRIPTIONS_URL } from '../lib/purchases';
import { noWidow } from '../lib/text';
import { useStore } from '../state/store';
import { box, radii, roles, useTheme } from '../theme';
import { useAdminMode } from '../lib/discoverApi';

/**
 * Settings (Round 6): iOS grouped lists. Pro, then Kitchen, Notifications, Diet and About, each a white card with thin lines
 * between 52pt rows; a value sits on the right in grey. The fox's name opens a small sheet. Opened from the gear on Profile.
 */
export default function Settings() {
  const t = useTheme();
  const admin = useAdminMode();
  const toast = useToast();
  const { units, setUnits, pro, profile, setProfile, goals, setGoals } = useStore();
  const reminder = profile.reminder ?? { enabled: false, time: '18:00' };
  const { isPro, trialDaysLeft, offerPro } = useProGate();
  const toggle = (value: boolean, onValueChange: (on: boolean) => void, label: string, testID: string) => (
    <Switch value={value} onValueChange={onValueChange} trackColor={{ true: roles.success, false: roles.empty }} thumbColor={roles.surface} ios_backgroundColor={roles.empty} accessibilityLabel={label} testID={testID} />
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <PageHeader title="Settings" mode="cancel" cancelLabel="Done" inSheet />
      <ScrollView contentContainerStyle={{ padding: t.layout.screen, paddingTop: 8, paddingBottom: 48 }}>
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

        <Group title="Kitchen" footer="Sounds are soft ticks and celebrations. They follow the silent switch.">
          <Row label="Units">
            <Segmented label="Units" value={units} onChange={(u: Units) => setUnits(u)} options={[{ label: 'Metric', value: 'metric' }, { label: 'US', value: 'us' }]} />
          </Row>
          {/* Discover's two looks: the full-screen feed, or the older page with a grid of cards. */}
          <Row label="Discover">
            <Segmented label="Discover" value={profile.discover ?? 'feed'} onChange={(discover: 'feed' | 'grid') => setProfile({ discover })} options={[{ label: 'Feed', value: 'feed' }, { label: 'Grid', value: 'grid' }]} />
          </Row>
          {/* Used in his lines and your notifications. */}
          <Row label="Fox’s name" value={profile.foxName?.trim() || DEFAULT_FOX_NAME} onPress={() => router.push('/fox-name')} testID="fox-name-setting" />
          <Row label="Sounds">{toggle(profile.sounds !== false, (on) => setProfile({ sounds: on }), 'Sounds', 'sounds-switch')}</Row>
          {/* Pro: daily protein and calorie goals on Profile. */}
          {isPro && <Row label="Daily goals">{toggle(goalsOn(goals), (on) => setGoals({ ...goals, on }), 'Daily goals', 'goals-switch')}</Row>}
        </Group>

        <Group title="Notifications" footer={noWidow('The dinner idea skips days you cooked. The streak saver comes at 8\u00A0pm when a 3\u2011day streak hasn’t had today’s cook.')}>
          {/* The time and tone are set in one place: the Reminder screen. */}
          <Row label="Daily dinner idea" value={reminder.enabled ? timeLabel(reminder.time) : 'Off'} valueTestID="reminder-value" onPress={() => router.push('/reminder')} accessibilityLabel={`Daily dinner idea, ${reminder.enabled ? timeLabel(reminder.time) : 'off'}`} testID="reminder-row" />
          <Row label="Streak saver">
            {toggle(
              !!profile.streakSaver,
              async (on) => {
                setProfile({ streakSaver: on });
                if (!on || (await askReminderPermission()) || Platform.OS === 'web') return;
                setProfile({ streakSaver: false });
                toast({ message: 'Turn on notifications in Settings', tone: 'warning' });
              },
              'Streak saver',
              'saver-switch',
            )}
          </Row>
        </Group>

        {/* Your diet from onboarding: Home and every pick only show recipes that fit it. */}
        <Group title="Diet" footer={profile.diets.length ? 'Only recipes that fit are shown.' : 'No preference: every recipe is shown.'}>
          <View style={styles.chips} testID="diet-setting">
            {dietOptions.map((d) => (
              <Chip key={d} label={d} selected={profile.diets.includes(d)} onPress={() => setProfile({ diets: profile.diets.includes(d) ? profile.diets.filter((x) => x !== d) : [...profile.diets, d] })} />
            ))}
          </View>
        </Group>

        <Group title="About">
          {/* Admin mode (the owner): a long press here opens the code screen; the server checks the code. */}
          <Row label="Privacy" onPress={() => router.push('/privacy')} onLongPress={() => router.push('/admin')} />
          <Row label="Photo credits" onPress={() => router.push('/photo-credits')} testID="photo-credits-row" />
          {admin && <Row label="Admin" onPress={() => router.push('/admin')} accessibilityLabel="Admin: reports and Discover" testID="admin-row" />}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, paddingVertical: 6 },
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16 },
});
