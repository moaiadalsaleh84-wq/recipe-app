import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { PageHeader } from '../components/PageHeader';
import { isIOS } from '../navigation/screenOptions';
import { layout, radii, useTheme } from '../theme';

/**
 * PLACEHOLDER privacy policy. Apple requires a privacy policy link in the app and in App Store
 * Connect. Have this reviewed, publish it at a public URL (set PRIVACY_URL in src/lib/purchases.ts),
 * and keep it in sync with what the app and the import server actually do.
 */
const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: 'The short version',
    body: [
      'Pantry Pop has no accounts, no ads and no tracking. Your recipes, plans, pantry and lists are stored on your phone only.',
      'The only time data leaves your phone is when you import a recipe, and (once real payments are on) when you buy Pro through Apple.',
    ],
  },
  {
    title: 'When you import a recipe',
    body: [
      'We send the link or text you pasted to the Pantry Pop import server.',
      'The server downloads that public page (or the public caption from TikTok, YouTube or Instagram) and sends the recipe text to Anthropic’s Claude API, which turns it into ingredients and steps. Anthropic processes it under its commercial terms and does not use it to train models.',
      'A small copy of the imported recipe’s cover photo is sent through our server to Google’s Gemini, which finds the text and the dish in it so the app can crop the text out. Our server doesn’t keep the photo. If a TikTok’s caption has no recipe, Gemini also reads the public video. Photos you take or pick yourself are never sent.',
      'With each import the app also sends a random install ID made on your phone. It isn’t linked to your name, email or Apple ID. The server uses it, and your IP address, only to limit how many imports can be made in a row. Both are stored only as one-way scrambled codes (hashes), and deleted after 2 days.',
      'To avoid paying twice for the same page, the server keeps the result for a link for up to 7 days. Pasted text that isn’t a link is not kept.',
    ],
  },
  {
    title: 'Purchases',
    body: ['Subscriptions are handled by Apple. When real payments are switched on, purchase status is checked through RevenueCat, using an anonymous ID. We never see your card details.'],
  },
  {
    title: 'Your choices',
    body: ['Deleting the app deletes everything stored on your phone. Questions or deletion requests: contact@example.com (placeholder: replace with your real address).'],
  },
];

export default function Privacy() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg }}>
      <PageHeader title="Privacy" mode="cancel" inSheet={isIOS} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.placeholder, { ...t.box }]}>
          <Text style={[t.type.footnote, { color: t.c.ink }]} testID="privacy-placeholder">
            Placeholder policy for testing. It describes what this version of the app does, but it hasn’t been reviewed by a lawyer yet.
          </Text>
        </View>
        {SECTIONS.map((s) => (
          <View key={s.title} style={{ marginTop: 24, gap: 8 }}>
            <Text style={[t.type.headline, { color: t.c.ink }]} accessibilityRole="header">
              {s.title}
            </Text>
            {s.body.map((p, i) => (
              <Text key={i} style={[t.type.body, { color: t.c.ink }]}>
                {p}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screen, paddingBottom: 56, width: '100%', maxWidth: 640, alignSelf: 'center' },
  placeholder: { borderRadius: radii.small, padding: 12 },
});
