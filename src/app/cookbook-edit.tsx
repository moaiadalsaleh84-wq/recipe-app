import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { Text } from '../components/Text';
import { FitSheet } from '../components/FitSheet';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui';
import { showPaywall, useProGate } from '../lib/pro';
import { useStore } from '../state/store';
import { radii, typography, useTheme } from '../theme';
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
  // The sheet can open before the cookbook is known: fill in its name as soon as it is, unless they already typed.
  const typed = useRef(false);
  useEffect(() => {
    if (existing && !typed.current) setName(existing.name);
  }, [existing]);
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
    <FitSheet header={<PageHeader title={existing ? 'Rename' : 'New cookbook'} mode="cancel" inSheet />} contentStyle={styles.body} testID="cookbook-sheet">
        <Text style={[t.type.footnote, { color: t.c.ink2, marginBottom: 8, ...t.fonts.semibold, ...typography.callout }]}>Name</Text>
        <TextInput maxFontSizeMultiplier={1.3}
          value={name}
          onChangeText={(v) => {
            typed.current = true;
            setName(v);
          }}
          placeholder="e.g. Meal prep, Date night"
          placeholderTextColor={t.c.ink3}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={save}
          maxLength={40}
          accessibilityLabel="Cookbook name"
          style={[t.type.input, styles.input, { color: t.c.ink, ...t.box }]}
        />
        <Button label={existing ? 'Save' : 'Create cookbook'} icon={existing ? 'check' : 'plus'} onPress={save} disabled={!valid} style={{ marginTop: 20 }} />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 16 },
  input: { minHeight: 50, borderRadius: radii.input, paddingHorizontal: 16, borderCurve: 'continuous', outlineStyle: 'none' } as never,
});
