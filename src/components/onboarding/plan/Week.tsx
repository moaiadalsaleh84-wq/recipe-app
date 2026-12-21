/** 23: the first week, built from their answers. */
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { recipePhotos } from '../../../data/recipePhotos';
import { clock, minutesOf } from '../../../lib/dinnerTime';
import { DAY_NAMES, type WeekDay } from '../../../lib/firstWeek';
import { showTime } from '../../../lib/showTime';
import { color, type } from '../../../theme/brio';
import { Button, Plate, Screen } from '../../brio';
import { smallHead, useCompact } from '../../brio/compact';
import { Text } from '../../Text';
import { TopBar } from '../kit';
import { Card, RiseText } from '../motion';

type Props = { name: string; people: number; maxMinutes: number; diets: readonly string[]; dinner: string; week: WeekDay[]; onBack: () => void; onContinue: () => void };

export function Week({ name, people, maxMinutes, diets, dinner, week, onBack, onContinue }: Props) {
  const chips = [`For ${people}`, maxMinutes >= 60 ? 'Any length' : `Up to ${maxMinutes} min`, diets.length ? diets.slice(0, 2).join(' · ') + (diets.length > 2 ? ` +${diets.length - 2}` : '') : '', showTime(dinner)].filter(Boolean);
  const compact = useCompact();
  const tight = compact || week.length > 5;
  return (
    <Screen
      header={<TopBar chapter={3} fraction={0.8} onBack={onBack} />}
      footer={
        <View>
          <Text style={styles.built}>Built from your answers. Change anything later.</Text>
          <Button label="Looks good" onPress={onContinue} testID="week-continue" />
        </View>
      }>
      <RiseText style={[type.xl, styles.title, compact && smallHead, compact && { marginTop: 8 }]}>{name ? `Your first week, ${name}.` : 'Your first week.'}</RiseText>
      <View style={styles.chips}>
        {chips.map((c) => (
          <View key={c} style={styles.chip}>
            <Text style={styles.chipText}>{c}</Text>
          </View>
        ))}
      </View>
      <View style={styles.days}>
        {week.map((d, i) => (
          <Card key={d.date.getDate()} i={i}>
          <View style={[styles.day, tight && styles.tight, i > 0 && styles.line]} accessible>
            <View style={styles.dn}>
              <Text style={[styles.dayName, !d.cooking && styles.off]}>{DAY_NAMES[d.date.getDay()]}</Text>
              <Text style={styles.dayNumber}>{d.date.getDate()}</Text>
            </View>
            {!d.cooking ? (
              <Text style={[type.footnote, styles.off]}>Night off</Text>
            ) : d.recipe ? (
              <>
                {/* Every dish has its photo, or the butter plate with its first letter: never an empty circle. */}
                <Plate source={recipePhotos[d.recipe.id]?.square ?? (d.recipe.image || undefined)} name={d.recipe.title} size={44} />
                <View style={styles.what}>
                  <Text style={[type.callout, styles.bold]} numberOfLines={1}>
                    {d.recipe.title}
                  </Text>
                  <Text style={[type.footnote, styles.mute]}>{`${d.recipe.minutes} min · start at ${showTime(clock(Math.floor((minutesOf(dinner) - d.recipe.minutes) / 5) * 5))}`}</Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.slot}>
                  <Svg width={18} height={18} viewBox="0 0 18 18">
                    <Path d="M9 3v12M3 9h12" stroke={color.ink3} strokeWidth={2.4} strokeLinecap="round" />
                  </Svg>
                </View>
                <View style={styles.what}>
                  <Text style={[type.callout, styles.bold]}>Pick a recipe</Text>
                  <Text style={[type.footnote, styles.mute]}>Nothing here fits yet</Text>
                </View>
              </>
            )}
          </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: { height: 30, paddingHorizontal: 14, borderRadius: 15, backgroundColor: color.fill, justifyContent: 'center' },
  chipText: { ...type.footnote, fontWeight: '600' },
  days: { marginTop: 12 },
  day: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tight: { height: 52 },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  dn: { width: 40 },
  dayName: { ...type.m, fontSize: 20, lineHeight: 22 },
  dayNumber: { ...type.caption, fontWeight: '600', color: color.ink3 },
  off: { color: color.ink3 },
  what: { flex: 1 },
  bold: { fontWeight: '700' },
  mute: { color: color.ink2 },
  slot: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', borderColor: '#CFCBC2', alignItems: 'center', justifyContent: 'center' },
  built: { ...type.footnote, color: color.ink2, textAlign: 'center', marginBottom: 12 },
});
