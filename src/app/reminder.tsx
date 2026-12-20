/** The dinner idea: what it looks like, the time, and Save. Saving turns it on (asking for permission). */
import { IconButton } from '../components/ui/IconButton';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MonoLabel, TextButton } from '../components/night';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { timeLabel } from '../data/onboarding';
import { askReminderPermission } from '../lib/dinnerReminders';
import { haptics } from '../lib/haptics';
import { pantryMatch } from '../lib/moods';
import { reminderBody } from '../lib/reminderText';
import { useTonightPick } from '../lib/tonightPick';
import { useReminderPermission } from '../lib/useReminderPermission';
import { Icon } from '../components/Icon';
import { useStore } from '../state/store';
import { box, radii, roles, typography, useTheme } from '../theme';
import { TopFade } from '../components/TopFade';
import { Button } from '../components/ui/Button';

/** "17:00" moved by `min` minutes, kept within the day. */
function shift(time: string, min: number) {
  const [h, m] = time.split(':').map(Number);
  const total = Math.min(23 * 60 + 30, Math.max(0, h * 60 + m + min));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** "17:00" → "5:00 pm" (always with minutes, like a notification's time). */
function clock(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

export default function ReminderScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { profile, setProfile, pantry } = useStore();
  const { tonight } = useTonightPick();
  const { perm: permParam } = useLocalSearchParams<{ perm?: string }>();
  const perm = useReminderPermission(permParam);
  const saved = profile.reminder ?? { enabled: false, time: '17:30' };
  const [time, setTime] = useState(saved.time);
  // Only a real dish of yours is shown as the example.
  const recipe = tonight?.recipe;
  const example = recipe ? reminderBody({ title: recipe.title, minutes: recipe.minutes, ...pantryMatch(recipe, pantry) }) : 'Save a recipe first: your ideas come from what you save.';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'));
  const save = async () => {
    // Saved and closed with the tap; off again if notifications turn out not to be allowed.
    setProfile({ reminder: { enabled: true, time } });
    haptics.success();
    close();
    const granted = (await askReminderPermission()) || Platform.OS === 'web';
    if (!granted) setProfile({ reminder: { enabled: false, time } });
    toast(granted ? { message: `Dinner idea at ${timeLabel(time)}`, icon: 'bell' } : { message: 'Turn on notifications in Settings', tone: 'warning' });
  };
  const turnOff = () => {
    setProfile({ reminder: { ...saved, enabled: false } });
    toast({ message: 'Dinner reminders off', icon: 'bell' });
    close();
  };

  return (
    <View style={{ flex: 1, backgroundColor: roles.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 24 }}>
        <IconButton icon="back" label="Back" onPress={close} />
        <Text style={[t.type.display, { color: t.c.ink, marginTop: 20 }]} accessibilityRole="header">
          Dinner reminder
        </Text>
        {/* Notifications switched off in the phone's Settings: nothing can reach you, so say so first. */}
        {perm === 'denied' && (
          <View style={[styles.off, { ...box }]} testID="notifications-off">
            <View style={styles.offHead}>
              <Icon name="bell" size={18} color={roles.streak} />
              <Text style={[t.type.headline, { color: t.c.ink, flex: 1 }]}>Notifications are off</Text>
            </View>
            <Text style={[t.type.callout, { color: t.c.ink, marginTop: 4 }]}>Your dinner ideas need them to reach you. Turn them on for Brio in Settings.</Text>
            <Button label="Open Settings" kind="secondary" size="small" onPress={() => void Linking.openSettings()} style={{ marginTop: 12, alignSelf: 'flex-start' }} faceStyle={{ paddingHorizontal: 16 }} testID="open-settings" />
          </View>
        )}
        <MonoLabel color={t.c.ink} style={{ marginTop: 24, marginBottom: 12 }}>What it looks like</MonoLabel>
        <View style={styles.notif} accessible accessibilityLabel={`Example at ${clock(time)}: ${example}`}>
          <View style={[styles.appIcon, { backgroundColor: t.c.brand }]}>
            <Text style={styles.appIconText}>b</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.notifHead}>
              <Text style={[t.type.headline, { color: t.c.ink, ...typography.headline }]}>Brio</Text>
              <Text style={[t.type.callout, { color: t.c.ink2 }]}>{clock(time)}</Text>
            </View>
            <Text style={[t.type.body, { color: t.c.ink, marginTop: 4 }]}>{example}</Text>
          </View>
        </View>
        <View style={[styles.timeRow, { marginTop: 24 }]}>
          <Text style={[t.type.body, { color: t.c.ink, flex: 1 }]}>Remind me at</Text>
          <IconButton icon="minus" label="30 minutes earlier" onPress={() => setTime((x) => shift(x, -30))} />
          <Text style={[t.type.amount, styles.time, { color: t.c.ink }]} testID="reminder-time">
            {clock(time).toUpperCase()}
          </Text>
          <IconButton icon="plus" label="30 minutes later" onPress={() => setTime((x) => shift(x, 30))} />
        </View>
      </ScrollView>
      {/* Nothing scrolls up under the clock. */}
      <TopFade />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 12, paddingTop: 8 }}>
        <Button label="Save" onPress={() => void save()} testID="reminder-save" />
        {/* The only place reminders are set, so also the place to switch them off. */}
        {saved.enabled && <TextButton label="Turn off reminders" small onPress={turnOff} style={{ alignSelf: 'center', marginTop: 12 }} testID="reminder-off" />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  off: { marginTop: 20, padding: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  offHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notif: { ...box, flexDirection: 'row', gap: 16, padding: 16, borderRadius: radii.card, borderCurve: 'continuous' },
  appIcon: { width: 38, height: 38, borderRadius: radii.small, alignItems: 'center', justifyContent: 'center' },
  appIconText: { ...typography.callout, color: roles.onBrand },
  notifHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  time: { minWidth: 86, textAlign: 'center', ...typography.body },
});
