/**
 * All badges, opened from "See all badges" on Profile: your level, every badge with what it takes and
 * how far you are, and the stickers you've found (never the ones you haven't).
 */
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { badgeColor } from '../components/badgeColor';
import { Icon } from '../components/Icon';
import { Bar } from '../components/night';
import { PageHeader } from '../components/PageHeader';
import { Text } from '../components/Text';
import { Section, SectionHeader, Separator } from '../components/ui';
import { allStickers } from '../data/stickers';
import { BADGES } from '../lib/progress';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { night, radii, useTheme } from '../theme';

export default function BadgesScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { cooked, customRecipes, plan, favorites, fun } = useStore();
  const { streak, xp, level } = useStats();
  const input = { cooked, customRecipes, plan, favorites, fun, streak };
  const found = allStickers.filter((s) => (fun.stickers ?? []).includes(s.id));

  return (
    <View style={{ flex: 1, backgroundColor: night.bg }} testID="badges-screen">
      <PageHeader title="Badges" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.layout.screen, paddingTop: 12, paddingBottom: insets.bottom + 40, width: '100%', maxWidth: 700, alignSelf: 'center' }}>
        <View accessible accessibilityLabel={`Level ${level.level}, ${level.title}. ${xp} XP. ${level.next ? `${level.toNext} XP to ${level.next.title}` : 'Top level'}`} testID="xp-label">
          <View style={styles.levelRow}>
            <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]} numberOfLines={1}>{`Level ${level.level} · ${level.title}`}</Text>
            <Text style={[t.type.subhead, { color: t.colors.secondaryLabel }]}>{`${xp} XP`}</Text>
          </View>
          <Bar value={level.progress} color={night.lilac} height={8} style={{ marginTop: 10 }} />
          <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, marginTop: 8 }]}>{level.next ? `${level.toNext} XP to ${level.next.title}` : 'Top level'}</Text>
        </View>

        <View style={{ height: 24 }} />
        <Section>
          {BADGES.map((b, i) => {
            const got = fun.badges.includes(b.id);
            const [done, needed] = b.count(input);
            const count = `${Math.min(done, needed)} of ${needed}`;
            return (
              <View key={b.id}>
                {i > 0 && <Separator inset={64} />}
                <View style={styles.row} accessible accessibilityLabel={`${b.title}. ${b.hint}. ${got ? 'Earned' : count}.`}>
                  <View style={[styles.coin, { backgroundColor: got ? badgeColor(b.id) : night.raised }]}>
                    <Icon name={b.icon} size={18} color={got ? night.onBright : night.tertiary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[t.type.headline, { color: t.colors.label }]}>{b.title}</Text>
                    <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>{b.hint}</Text>
                  </View>
                  {got ? <Icon name="check" size={16} color={night.green} /> : <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, fontVariant: ['tabular-nums'] }]}>{count}</Text>}
                </View>
              </View>
            );
          })}
        </Section>

        {found.length > 0 && (
          <>
            <SectionHeader title="Stickers you’ve found" />
            <View style={styles.stickers} testID="sticker-book">
              {found.map((s) => (
                <View key={s.id} style={styles.sticker} accessible accessibilityLabel={`${s.name} sticker`}>
                  <View style={[styles.disc, { backgroundColor: t.pop[s.color] }]}>
                    <Icon name={s.icon} size={22} color={night.onBright} />
                  </View>
                  <Text style={[t.type.footnote, { color: t.colors.label, textAlign: 'center' }]} numberOfLines={2}>
                    {s.name}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  levelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
  coin: { width: 36, height: 36, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
  stickers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  sticker: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  disc: { width: 52, height: 52, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center' },
});
