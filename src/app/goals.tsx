import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { PageHeader } from '../components/PageHeader';
import { Text } from '../components/Text';
import { Button, Stepper } from '../components/ui';
import { useStore } from '../state/store';
import { useTheme } from '../theme';

/** Daily protein and calorie goals (a native iOS sheet from the You page): a stepper for each (tap ± or hold; tap the number to type). */
export default function Goals() {
  const t = useTheme();
  const { goals, setGoals } = useStore();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/progress'));
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.groupedBackground }}>
      <PageHeader title="Daily goals" mode="none" inSheet />
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]}>Protein (g)</Text>
          <Stepper value={goals.protein} onChange={(v) => setGoals({ ...goals, protein: v, on: true })} min={40} max={300} step={5} label="protein goal" editable />
        </View>
        <View style={styles.row}>
          <Text style={[t.type.headline, { color: t.colors.label, flex: 1 }]}>Calories (kcal)</Text>
          <Stepper value={goals.calories} onChange={(v) => setGoals({ ...goals, calories: v, on: true })} min={1000} max={5000} step={50} label="calorie goal" editable />
        </View>
        <Text style={[t.type.footnote, { color: t.colors.secondaryLabel }]}>Meals you finish in Cook Mode count toward today, one serving each. Recipe nutrition is estimated.</Text>
        <Button label="Done" onPress={close} testID="goals-done" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
