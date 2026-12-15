import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../components/Text';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui';
import { showPaywall, useProGate } from '../lib/pro';
import { useStore } from '../state/store';
import { useTheme, typography, radii } from '../theme';
import { shortName } from '../lib/text';

/**
 * Sheet to create a cookbook (no id) or rename one (?id=).
 * With ?addRecipe=<id>, the new cookbook starts with that recipe in it.
 */
export default function CookbookEdit() {
  const t = useTheme();
  const toast = useToast();
  const { id, addRecipe } = useLocalSearchParams<{ id?: string; addRecipe?: string }>();
  const { cookbooks, addCookbook, renameCookbook, toggleInCookbook } = useStore();
  const existing = cookbooks.find((c) => c.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const valid = name.trim().length > 0;
  const { canAddCookbook } = useProGate();

  const save = () => {
    if (!valid) return;
    if (existing) {
      renameCookbook(existing.id, name);
      toast({ message: `Renamed to ${shortName(name)}`, icon: 'edit' });
    } else {
      if (!canAddCookbook) {
        if (router.canGoBack()) router.back();
        else router.replace('/');
        showPaywall('cookbooks');
        return;
      }
      const newId = addCookbook(name);
      if (addRecipe) toggleInCookbook(newId, addRecipe);
      toast({ message: `Created ${shortName(name)}`, icon: 'book' });
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.groupedBackground }}>
      <PageHeader title={existing ? 'Rename cookbook' : 'New cookbook'} mode="cancel" inSheet />
      <View style={styles.body}>
        <Text style={[t.type.footnote, { color: t.colors.secondaryLabel, marginBottom: 8, fontFamily: t.fonts.display, fontWeight: 'normal', ...typography.callout }]}>Name</Text>
        <TextInput maxFontSizeMultiplier={1.3}
          value={name}
          onChangeText={setName}
          placeholder="e.g. Meal prep, Date night"
          placeholderTextColor={t.colors.tertiaryLabel}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={save}
          maxLength={40}
          accessibilityLabel="Cookbook name"
          style={[t.type.input, styles.input, { color: t.colors.label, backgroundColor: t.colors.cell, ...t.chunky.card }]}
        />
        <Button label={existing ? 'Save' : 'Create cookbook'} icon={existing ? 'check' : 'plus'} onPress={save} disabled={!valid} style={{ marginTop: 20 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16 },
  input: { minHeight: 50, borderRadius: radii.input, paddingHorizontal: 14, borderCurve: 'continuous', outlineStyle: 'none' } as never,
});
