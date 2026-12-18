import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { PageHeader } from '../components/PageHeader';
import { PressableScale } from '../components/ui/PressableScale';
import { Text } from '../components/Text';
import { useToast } from '../components/ui/Toast';
import { photoCredits } from '../data/photoCredits';
import { useStore } from '../state/store';
import { useTheme } from '../theme';

/** Settings → Photo credits: who took each recipe photo, where it's from, and its license. */
export default function PhotoCredits() {
  const t = useTheme();
  const toast = useToast();
  const { getRecipe } = useStore();
  const open = (url: string) => Linking.openURL(url).catch(() => toast({ message: 'Couldn’t open the link', tone: 'warning' }));
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <PageHeader title="Photo credits" mode="cancel" inSheet />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[t.type.body, { color: t.c.ink2 }]}>Recipe photos are from Unsplash and Pexels, free for commercial use. Thank you to these photographers.</Text>
        <PressableScale onPress={() => open('https://github.com/microsoft/fluentui-emoji')} accessibilityRole="link" accessibilityLabel="Ingredient icons are Fluent Emoji by Microsoft, MIT licence" style={styles.row} testID="credits-icons">
          <Text style={[t.type.headline, { color: t.c.ink }]}>Ingredient icons</Text>
          <Text style={[t.type.callout, { color: t.c.ink2 }]}>Fluent Emoji by Microsoft · MIT licence</Text>
        </PressableScale>
        {photoCredits.length === 0 ? (
          <Text style={[t.type.callout, { color: t.c.ink2, marginTop: 16 }]} testID="credits-empty">
            New recipe photos are still being chosen.
          </Text>
        ) : (
          photoCredits.map((c) => (
            <PressableScale key={c.recipeId} onPress={() => open(c.url)} accessibilityRole="link" accessibilityLabel={`${getRecipe(c.recipeId)?.title ?? c.recipeId}, photo by ${c.photographer} on ${c.site}`} style={styles.row}>
              <Text style={[t.type.headline, { color: t.c.ink }]}>{getRecipe(c.recipeId)?.title ?? c.recipeId}</Text>
              <Text style={[t.type.callout, { color: t.c.ink2 }]}>
                Photo by {c.photographer} on {c.site} · {c.license}
              </Text>
            </PressableScale>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 56, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { marginTop: 8, paddingVertical: 12, gap: 4 },
});
