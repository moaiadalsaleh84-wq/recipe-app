import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { BottomBar, useBottomBar } from '../components/BottomBar';
import { Text } from '../components/Text';
import { Button, Chip, EmptyState, IconButton, OptionRow, SectionHeader, Segmented, Stepper } from '../components/ui';
import { Checkbox } from '../components/ui/Checkbox';
import { RecipeCard } from '../components/ui/RecipeCard';
import { useToast } from '../components/ui/Toast';
import { recipePhotos } from '../data/recipePhotos';
import { useStore } from '../state/store';
import { box, radii, roles, typography } from '../theme';

const TYPE = ['display', 'title1', 'title2', 'headline', 'body', 'callout', 'footnote', 'caption'] as const;
const COLORS = ['bg', 'surface', 'ink', 'ink2', 'ink3', 'hairline', 'brand', 'brandPressed', 'success', 'night'] as const;

/**
 * Dev tool, not part of the app: the whole design system on one page (type, colors, every shared component).
 * Only enabled in builds made with EXPO_PUBLIC_DEV_ROUTES=1.
 */
export default function DevSystem() {
  const toast = useToast();
  const { allRecipes } = useStore();
  const bar = useBottomBar();
  const [chip, setChip] = useState(true);
  const [seg, setSeg] = useState<'a' | 'b'>('a');
  const [n, setN] = useState(2);
  const [pick, setPick] = useState('a');
  if (process.env.EXPO_PUBLIC_DEV_ROUTES !== '1') return null;
  const photo = Object.values(recipePhotos)[0]?.card;
  return (
    <View style={{ flex: 1, backgroundColor: roles.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 56, paddingBottom: bar.space }}>
        {TYPE.map((k) => (
          <Text key={k} style={[typography[k], { color: roles.ink, marginBottom: 8 }]}>{`${k} ${typography[k].fontSize}/${typography[k].lineHeight}`}</Text>
        ))}

        <SectionHeader title="Colour" />
        <View style={styles.wrap}>
          {COLORS.map((k) => (
            <View key={k} style={{ width: 60, gap: 4 }}>
              <View style={[box, { height: 44, borderRadius: radii.small, backgroundColor: roles[k] }]} />
              <Text style={[typography.footnote, { color: roles.ink2 }]} numberOfLines={1}>
                {k}
              </Text>
            </View>
          ))}
        </View>

        <SectionHeader title="Buttons" action={{ label: 'See all', onPress: () => {} }} />
        <View style={{ gap: 12 }}>
          <Button label="Primary" onPress={() => {}} />
          <Button kind="dark" label="Dark" onPress={() => {}} />
          <Button kind="secondary" label="Secondary" icon="camera" onPress={() => {}} />
          <Button kind="secondary" danger label="Delete" onPress={() => {}} />
          <Button label="Disabled" disabled onPress={() => {}} />
          <Button label="Loading" loading onPress={() => {}} />
          <Button kind="plain" label="Plain" onPress={() => {}} />
        </View>

        <SectionHeader title="Icon buttons" />
        <View style={styles.wrap}>
          <IconButton icon="back" label="Back" onPress={() => {}} />
          <IconButton icon="heart" label="Save" onPress={() => {}} />
          <IconButton icon="plus" label="Add" disabled onPress={() => {}} />
        </View>
        <View style={styles.photo}>
          {photo ? <Image source={photo as number} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          <IconButton icon="back" label="Back" onPhoto onPress={() => {}} />
          <IconButton icon="heartFill" color={roles.brand} label="Saved" onPhoto onPress={() => {}} />
        </View>

        <SectionHeader title="Options" />
        <View style={{ gap: 12 }}>
          <OptionRow label="Eat healthier" icon="heart" selected={pick === 'a'} onPress={() => setPick('a')} />
          <OptionRow label="Spend less" detail="Plan the week, shop once" icon="cart" selected={pick === 'b'} onPress={() => setPick('b')} />
        </View>

        <SectionHeader title="Chips and controls" />
        <View style={styles.wrap}>
          <Chip label="Vegetarian" selected={chip} onPress={() => setChip(!chip)} />
          <Chip label="Under 30 min" icon="clock" onPress={() => {}} />
          <Chip label="Save 50%" good />
          <Checkbox checked />
          <Checkbox checked={false} />
        </View>
        <View style={[styles.wrap, { marginTop: 16 }]}>
          <Segmented label="Demo" value={seg} onChange={setSeg} options={[{ label: 'Metric', value: 'a' }, { label: 'US', value: 'b' }]} />
          <Stepper label="servings" value={n} onChange={setN} />
        </View>

        <SectionHeader title="Recipe card" />
        {allRecipes[0] ? <RecipeCard recipe={allRecipes[0]} width={164} /> : null}

        <SectionHeader title="Empty state" />
        <EmptyState fox title="Nothing planned yet" message="Pick tonight’s dinner to start the week." action={{ label: 'Plan tonight', onPress: () => {} }} />
      </ScrollView>
      <BottomBar bar={bar}>
        <Button kind="secondary" label="Show a toast" onPress={() => toast({ message: 'Recipe deleted', icon: 'trash', tone: 'info' })} />
        <Button label="Start cooking" onPress={() => {}} style={{ flex: 1 }} />
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  photo: { height: 120, borderRadius: radii.card, overflow: 'hidden', marginTop: 12, padding: 12, flexDirection: 'row', justifyContent: 'space-between' },
});
