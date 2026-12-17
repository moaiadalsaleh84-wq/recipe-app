import { router } from 'expo-router';
import { Linking, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { PressableScale } from '../components/ui/PressableScale';
import { useToast } from '../components/ui/Toast';
import { Chip, Section, Segmented } from '../components/ui';
import { goalsOn, type Units } from '../data/mock';
import { DEFAULT_FOX_NAME, dietOptions, timeLabel } from '../data/onboarding';
import { askReminderPermission } from '../lib/dinnerReminders';
import { showPaywall, useProGate } from '../lib/pro';
import { MANAGE_SUBSCRIPTIONS_URL } from '../lib/purchases';
import { noWidow } from '../lib/text';
import { useStore } from '../state/store';
import { pop, useTheme, radii } from '../theme';
import { useAdminMode } from '../lib/discoverApi';

/** Settings: Pro, units, the daily dinner idea, privacy. Opened from the gear on Profile. */
export default function Settings() {
  const t = useTheme();
  const admin = useAdminMode();
  const toast = useToast();
  const { units, setUnits, pro, profile, setProfile, goals, setGoals } = useStore();
  const reminder = profile.reminder ?? { enabled: false, time: '18:00' };
  const { isPro, trialDaysLeft, offerPro } = useProGate();
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <PageHeader title="Settings" mode="cancel" cancelLabel="Done" inSheet />
      <ScrollView contentContainerStyle={{ padding: t.layout.screen }}>
        {/* Pro is offered only after your first "Dinner's served". */}
        {(isPro || offerPro) && (
          <Section tight>
          {isPro ? (
            <PressableScale
              onPress={() => Linking.openURL(MANAGE_SUBSCRIPTIONS_URL).catch(() => toast({ message: 'Couldn’t open the link', tone: 'warning' }))}
              style={styles.row}
              accessibilityLabel="Manage your Pro subscription"
              scaleTo={0.98}
            >
              <Icon name="crown" size={18} color={t.colors.label} />
              <View style={{ flex: 1 }}>
                <Text style={[t.type.body, { color: t.colors.label }]}>Pro</Text>
                <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]} testID="pro-status">
                  {trialDaysLeft !== null && trialDaysLeft >= 0 ? `Free trial, ${trialDaysLeft} ${trialDaysLeft === 1 ? 'day' : 'days'} left` : `${pro?.plan === 'yearly' ? 'Yearly' : 'Monthly'} plan`}
                </Text>
              </View>
              <Text style={[t.type.subhead, { color: t.colors.tint, ...t.fonts.semibold }]}>Manage</Text>
            </PressableScale>
          ) : (
            <PressableScale onPress={() => showPaywall('settings')} style={styles.row} accessibilityLabel="Upgrade to Pro" scaleTo={0.98}>
              <Icon name="crown" size={18} color={t.colors.label} />
              <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Upgrade to Pro</Text>
              <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />
            </PressableScale>
          )}
          </Section>
        )}
        <Section tight>
          {/* The name on the left, the choices on the right. (The app is light only, so no Look row.) */}
          <View style={styles.row}>
            <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Units</Text>
            <Segmented label="Units" value={units} onChange={(u: Units) => setUnits(u)} options={[{ label: 'Metric', value: 'metric' }, { label: 'US', value: 'us' }]} />
          </View>
        </Section>
        {/* Discover's two looks: the full-screen feed, or the older page with a grid of cards. */}
        <Section tight>
          <View style={styles.row}>
            <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Discover</Text>
            <Segmented label="Discover" value={profile.discover ?? 'feed'} onChange={(discover: 'feed' | 'grid') => setProfile({ discover })} options={[{ label: 'Feed', value: 'feed' }, { label: 'Grid', value: 'grid' }]} />
          </View>
        </Section>
        {/* The fox's name (set in onboarding): used in his lines and your notifications. */}
        <Section tight>
          <View style={styles.row}>
            <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]} numberOfLines={1}>Fox’s name</Text>
            <TextInput
              value={profile.foxName ?? DEFAULT_FOX_NAME}
              onChangeText={(v) => setProfile({ foxName: v })}
              onEndEditing={() => !profile.foxName?.trim() && setProfile({ foxName: DEFAULT_FOX_NAME })}
              placeholder={DEFAULT_FOX_NAME}
              placeholderTextColor={t.colors.tertiaryLabel}
              maxLength={16}
              autoCapitalize="words"
              returnKeyType="done"
              accessibilityLabel="Your fox’s name"
              style={[t.type.body, styles.nameInput, { color: t.colors.label, backgroundColor: t.night.raised }]}
              testID="fox-name-setting"
            />
          </View>
        </Section>
        {/* Soft sounds for ticks and celebrations (they follow the silent switch). On by default. */}
        <Section tight>
          <View style={styles.row}>
            <Icon name="sound" size={18} color={t.colors.label} />
            <View style={{ flex: 1 }}>
              <Text style={[t.type.body, { color: t.colors.label }]}>Sounds</Text>
              <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{noWidow('Soft sounds for ticks and celebrations. They follow the silent switch.')}</Text>
            </View>
            <Switch
              value={profile.sounds !== false}
              onValueChange={(on) => setProfile({ sounds: on })}
              trackColor={{ true: pop.leaf, false: pop.lilacTint }}
              thumbColor={pop.white}
              ios_backgroundColor={pop.lilacTint}
              accessibilityLabel="Sounds"
              testID="sounds-switch"
            />
          </View>
        </Section>
        {/* Your diet from onboarding: Home and every pick only show recipes that fit it. */}
        <Section tight>
          <View style={styles.dietRow} testID="diet-setting">
            <Text style={[t.type.body, { color: t.colors.label }]}>Diet</Text>
            <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>
              {profile.diets.length ? 'Only recipes that fit are shown.' : 'No preference: every recipe is shown.'}
            </Text>
            <View style={styles.chips}>
              {dietOptions.map((d) => (
                <Chip
                  key={d}
                  label={d}
                  selected={profile.diets.includes(d)}
                  onPress={() => setProfile({ diets: profile.diets.includes(d) ? profile.diets.filter((x) => x !== d) : [...profile.diets, d] })}
                />
              ))}
            </View>
          </View>
        </Section>
        {/* Pro: daily protein and calorie goals on the You page (moved here from You). */}
        {isPro && (
          <Section tight>
            <View style={styles.row}>
              <Icon name="target" size={18} color={t.colors.label} />
              <View style={{ flex: 1 }}>
                <Text style={[t.type.body, { color: t.colors.label }]}>Daily goals</Text>
                <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{noWidow('Protein and calories from the meals you cook')}</Text>
              </View>
              <Switch
                value={goalsOn(goals)}
                onValueChange={(on) => setGoals({ ...goals, on })}
                trackColor={{ true: pop.leaf, false: pop.lilacTint }}
                thumbColor={pop.white}
                ios_backgroundColor={pop.lilacTint}
                accessibilityLabel="Daily goals"
                testID="goals-switch"
              />
            </View>
          </Section>
        )}
        <Section tight>
          {/* The time and tone are set in one place: the Reminder screen. */}
          <PressableScale onPress={() => router.push('/reminder')} style={styles.row} accessibilityLabel={`Daily dinner idea, ${reminder.enabled ? timeLabel(reminder.time) : 'off'}`} scaleTo={0.98} testID="reminder-row">
            <Icon name="clock" size={18} color={t.colors.label} />
            <View style={{ flex: 1 }}>
              <Text style={[t.type.body, { color: t.colors.label }]}>Daily dinner idea</Text>
              <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{noWidow('One nudge a day, skipped on days you cooked')}</Text>
            </View>
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]} testID="reminder-value">{reminder.enabled ? timeLabel(reminder.time) : 'Off'}</Text>
            <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />
          </PressableScale>
          <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.colors.separator }]}>
            <Icon name="flameFill" size={18} color={t.pop.tomato} />
            <View style={{ flex: 1 }}>
              <Text style={[t.type.body, { color: t.colors.label }]}>Streak saver</Text>
              <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{noWidow('At 8\u00A0pm, a quick idea when a 3\u2011day streak hasn’t had today’s cook')}</Text>
            </View>
            <Switch
              value={!!profile.streakSaver}
              onValueChange={async (on) => {
                if (!on) return setProfile({ streakSaver: false });
                const granted = (await askReminderPermission()) || Platform.OS === 'web';
                if (granted) setProfile({ streakSaver: true });
                else toast({ message: 'Turn on notifications in Settings', tone: 'warning' });
              }}
              trackColor={{ true: pop.leaf, false: pop.lilacTint }}
              thumbColor={pop.white}
              ios_backgroundColor={pop.lilacTint}
              accessibilityLabel="Streak saver"
              testID="saver-switch"
            />
          </View>
        </Section>
        <Section tight>
          {/* Admin mode (the owner): a long press here opens the code screen; the server checks the code. */}
          <PressableScale onPress={() => router.push('/privacy')} onLongPress={() => router.push('/admin')} delayLongPress={1500} style={styles.row} accessibilityLabel="Privacy" scaleTo={0.98}>
            <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Privacy</Text>
            <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />
          </PressableScale>
          <PressableScale onPress={() => router.push('/photo-credits')} style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.colors.separator }]} accessibilityLabel="Photo credits" scaleTo={0.98} testID="photo-credits-row">
            <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Photo credits</Text>
            <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />
          </PressableScale>
          {admin && (
            <PressableScale onPress={() => router.push('/admin')} style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.colors.separator }]} accessibilityLabel="Admin: reports and Discover" scaleTo={0.98} testID="admin-row">
              <Text style={[t.type.body, { color: t.colors.label, flex: 1 }]}>Admin</Text>
              <Icon name="chevronRight" size={14} color={t.colors.tertiaryLabel} weight="semibold" />
            </PressableScale>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  nameInput: { minWidth: 120, maxWidth: 170, minHeight: 40, paddingHorizontal: 12, borderRadius: radii.input, textAlign: 'right', outlineStyle: 'none' } as never,
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, minHeight: 60, gap: 12 },
  dietRow: { paddingHorizontal: 16, paddingVertical: 14, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
