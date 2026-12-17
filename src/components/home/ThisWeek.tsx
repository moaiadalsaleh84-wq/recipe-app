/**
 * "This week" on Home: a dot for every day (filled once you cooked that day) and a ring that fills up to the
 * weekly challenge's five dinners. Once it's full and not claimed yet, the row opens the reward.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useFocusedValue } from '../../lib/useFocusedValue';
import { weekDaysFor } from '../../lib/week';
import { useStats } from '../../state/stats';
import { useStoreSelector } from '../../state/store';
import { radii, roles, typography } from '../../theme';
import { Icon } from '../Icon';
import { Text } from '../Text';
import { SectionHeader } from '../ui';
import { PressableScale } from '../ui/PressableScale';
import { Ring } from '../ui/Ring';

export function ThisWeek({ now }: { now: Date }) {
  const cooked = useStoreSelector((s) => s.cooked);
  const { challenge, challengeClaimed } = useStats(now);
  const days = new Set(cooked.map((c) => new Date(c.date).toDateString()));
  // It fills once you're back on Home to see it.
  const done = useFocusedValue(challenge.done);
  const claim = challenge.complete && !challengeClaimed;
  const count = Math.min(challenge.done, challenge.goal);
  const row = (
    <View style={styles.row}>
      <View style={styles.days}>
        {weekDaysFor(now).map((d) => {
          const on = days.has(d.day.toDateString());
          return (
            <View key={d.index} style={styles.day}>
              <View style={[styles.dot, d.isToday && styles.today, on && styles.on]}>{on ? <Icon name="check" size={10} color={roles.onBrand} weight="bold" /> : null}</View>
              <Text style={[typography.caption, { color: d.isToday ? roles.ink : roles.ink2 }]} maxFontSizeMultiplier={1.2}>
                {d.short[0]}
              </Text>
            </View>
          );
        })}
      </View>
      <Ring size={60} stroke={5} value={done / challenge.goal} color={roles.success}>
        <Text style={[typography.amount, { color: roles.ink }]} maxFontSizeMultiplier={1.1}>{`${count}/${challenge.goal}`}</Text>
      </Ring>
    </View>
  );
  return (
    <View testID="home-week">
      <SectionHeader title="This week" />
      {claim ? (
        <PressableScale onPress={() => router.push('/challenge')} accessibilityRole="button" accessibilityLabel="Five dinners this week. Claim your reward" testID="challenge-claim">
          {row}
          <View style={styles.claim}>
            <Icon name="trophy" filled size={18} color={roles.streak} />
            <Text style={[typography.headline, { color: roles.ink }]}>Challenge done! Claim it</Text>
            <Icon name="chevronRight" size={13} color={roles.ink2} />
          </View>
        </PressableScale>
      ) : (
        <View accessible accessibilityLabel={`${count} of ${challenge.goal} dinners cooked this week`} testID="challenge-row">
          {row}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  days: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 8 },
  dot: { width: 20, height: 20, borderRadius: radii.full, borderWidth: 1.5, borderColor: roles.empty, backgroundColor: roles.empty, alignItems: 'center', justifyContent: 'center' },
  today: { borderColor: roles.ink, backgroundColor: roles.surface },
  on: { backgroundColor: roles.success, borderColor: roles.success },
  claim: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8 },
});
