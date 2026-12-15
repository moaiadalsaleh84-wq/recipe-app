/**
 * Reminder tone (redesign 21): "How pushy should I be?" Gentle, Cheeky (recommended) or Dramatic,
 * three example notifications in that tone (with tonight's real dish, what's at home and your
 * streak), the time, and Save. Saving turns the dinner reminder on (asking for permission).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FOX_SIZE, Mascot } from '../components/mascot/Fox';
import { Divider, MonoLabel, RoundButton, TextButton } from '../components/night';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { timeLabel, type ReminderTone } from '../data/onboarding';
import { askReminderPermission } from '../lib/dinnerReminders';
import { haptics } from '../lib/haptics';
import { pantryMatch } from '../lib/moods';
import { TONES, toneText } from '../lib/reminderTone';
import { useTonightPick } from '../lib/tonightPick';
import { useReminderPermission } from '../lib/useReminderPermission';
import { Icon } from '../components/Icon';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { card as cardLook, night, useTheme, typography, radii } from '../theme';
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
  const { streak } = useStats();
  const { tonight } = useTonightPick();
  const { perm: permParam } = useLocalSearchParams<{ perm?: string }>();
  const perm = useReminderPermission(permParam);
  const saved = profile.reminder ?? { enabled: false, time: '17:00' };
  const [tone, setTone] = useState<ReminderTone>(saved.tone ?? 'cheeky');
  const [time, setTime] = useState(saved.time);
  const recipe = tonight?.recipe;
  const match = recipe ? pantryMatch(recipe, pantry) : { have: 2, needed: 5 };
  const ctx = { title: recipe?.title ?? 'Margherita Pizza', minutes: recipe?.minutes ?? 50, have: match.have || 2, needed: match.needed || 5, streak: Math.max(streak, 3) };
  const label = TONES.find((x) => x.id === tone)?.label ?? 'Cheeky';
  const previews = [
    { at: clock(time), text: toneText(tone, 'idea', ctx) },
    { at: clock(shift(time, 150)), text: toneText(tone, 'pantry', ctx) },
    { at: '9:45 pm', text: toneText(tone, 'streak', ctx) },
  ];
  const close = () => (router.canGoBack() ? router.back() : router.replace('/progress'));
  const save = async () => {
    const granted = (await askReminderPermission()) || Platform.OS === 'web';
    setProfile({ reminder: { enabled: granted, time, tone } });
    haptics.success();
    toast(granted ? { message: `${label} reminders at ${timeLabel(time)}`, icon: 'bell' } : { message: 'Notifications are off for Pantry Pop. Turn them on in Settings.', tone: 'warning' });
    close();
  };
  const turnOff = () => {
    setProfile({ reminder: { ...saved, enabled: false } });
    toast({ message: 'Dinner reminders off', icon: 'bell' });
    close();
  };

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 24 }}>
        <RoundButton icon="back" label="Back" onPress={close} size={40} />
        <View style={styles.top}>
          <Text style={[t.type.hero, { color: t.colors.label, flex: 1, marginTop: 40 }]} accessibilityRole="header">
            {'How pushy\nshould I be?'}
          </Text>
          <Mascot pose="giggle" size={FOX_SIZE.side} shadow style={{ marginRight: -12 }} />
        </View>
        {/* Notifications switched off in the phone's Settings: nothing can reach you, so say so first. */}
        {perm === 'denied' && (
          <View style={[styles.off, { backgroundColor: night.tint }]} testID="notifications-off">
            <View style={styles.offHead}>
              <Icon name="bell" size={18} color={night.amber} />
              <Text style={[t.type.cardTitle, { color: t.colors.label, flex: 1 }]}>Notifications are off</Text>
            </View>
            <Text style={[t.type.subhead, { color: t.colors.label, marginTop: 4 }]}>Your streak reminders and dinner nudges need them to reach you. Turn them on for Pantry Pop in Settings.</Text>
            <Button label="Open Settings" kind="secondary" size="small" onPress={() => void Linking.openSettings()} style={{ marginTop: 12, alignSelf: 'flex-start' }} faceStyle={{ paddingHorizontal: 16 }} testID="open-settings" />
          </View>
        )}
        <View style={styles.options} accessibilityRole="radiogroup">
          {TONES.map((o) => {
            const on = o.id === tone;
            return (
              <Button key={o.id} kind={on ? 'selected' : 'secondary'} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${o.label}, ${o.detail}`} onPress={() => setTone(o.id)} haptic="select" style={{ flex: 1 }} faceStyle={styles.optionFace} testID={`tone-${o.id}`}>
                {/* One column: the button lays its content out in a row, which ran the two texts into each other. */}
                <View style={styles.optionText}>
                <Text style={[styles.optionLabel, { color: on ? night.pink : t.colors.label }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {o.label}
                </Text>
                <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]} numberOfLines={1}>
                  {o.detail}
                </Text>
                </View>
              </Button>
            );
          })}
        </View>
        <MonoLabel color={t.colors.label} style={{ marginTop: 26, marginBottom: 12 }}>{`What ${label.toLowerCase()} sounds like`}</MonoLabel>
        <Animated.View key={tone} entering={FadeIn.duration(180)} style={{ gap: 10 }}>
          {previews.map((p, i) => (
            <View key={i} style={styles.notif} accessible accessibilityLabel={`Example at ${p.at}: ${p.text}`}>
              <View style={[styles.appIcon, { backgroundColor: t.c.brand }]}>
                <Text style={styles.appIconText}>pp</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.notifHead}>
                  <Text style={[t.type.headline, { color: t.colors.label, ...typography.headline }]}>Pantry Pop</Text>
                  <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{p.at}</Text>
                </View>
                <Text style={[t.type.body, { color: t.colors.label, marginTop: 2 }]}>{p.text}</Text>
              </View>
            </View>
          ))}
        </Animated.View>
        <Divider style={{ marginTop: 22 }} />
        <View style={styles.timeRow}>
          <Text style={[t.type.item, { color: t.colors.label, flex: 1 }]}>Remind me at</Text>
          <RoundButton icon="minus" label="30 minutes earlier" onPress={() => setTime((x) => shift(x, -30))} size={34} />
          <Text style={[t.type.mono, styles.time, { color: t.colors.label }]} testID="reminder-time">
            {clock(time).toUpperCase()}
          </Text>
          <RoundButton icon="plus" label="30 minutes later" onPress={() => setTime((x) => shift(x, 30))} size={34} />
        </View>
      </ScrollView>
      {/* Nothing scrolls up under the clock. */}
      <TopFade />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 12, paddingTop: 8 }}>
        <Button label="Save" onPress={() => void save()} testID="reminder-save" />
        {/* The only place reminders are set, so also the place to switch them off. */}
        {saved.enabled && <TextButton label="Turn off reminders" small onPress={turnOff} style={{ alignSelf: 'center', marginTop: 10 }} testID="reminder-off" />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-end' },
  options: { flexDirection: 'row', gap: 10, marginTop: 18 },
  off: { marginTop: 18, padding: 14, borderRadius: radii.card, borderCurve: 'continuous' },
  offHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionFace: { minHeight: 64, flexDirection: 'column', gap: 0, paddingHorizontal: 6 },
  optionText: { alignItems: 'center', flexShrink: 1 },
  optionLabel: { ...typography.headline },
  notif: { ...cardLook, flexDirection: 'row', gap: 14, padding: 14, borderRadius: radii.card, borderCurve: 'continuous' },
  appIcon: { width: 38, height: 38, borderRadius: radii.small, alignItems: 'center', justifyContent: 'center' },
  appIconText: { ...typography.callout, color: night.onPink },
  notifHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  time: { minWidth: 86, textAlign: 'center', ...typography.body },
});
