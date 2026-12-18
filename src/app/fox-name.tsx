import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { FitSheet } from '../components/FitSheet';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui';
import { DEFAULT_FOX_NAME } from '../data/onboarding';
import { haptics } from '../lib/haptics';
import { useStore } from '../state/store';
import { radii, useTheme } from '../theme';

/** The fox's name (a small sheet from Settings): used in his lines and your notifications. Empty: back to Pip. */
export default function FoxName() {
  const t = useTheme();
  const { profile, setProfile } = useStore();
  const [name, setName] = useState(profile.foxName ?? DEFAULT_FOX_NAME);
  const save = () => {
    setProfile({ foxName: name.trim() || DEFAULT_FOX_NAME });
    haptics.success();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };
  return (
    <FitSheet header={<PageHeader title="Your fox’s name" mode="cancel" inSheet />} contentStyle={styles.body} testID="fox-name-sheet">
      <TextInput
        maxFontSizeMultiplier={1.3}
        value={name}
        onChangeText={setName}
        placeholder={DEFAULT_FOX_NAME}
        placeholderTextColor={t.c.ink3}
        autoFocus
        selectTextOnFocus
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={save}
        maxLength={16}
        accessibilityLabel="Your fox’s name"
        style={[t.type.input, styles.input, { color: t.c.ink, ...t.box }]}
        testID="fox-name-input"
      />
      <Button label="Save" onPress={save} style={{ marginTop: 20 }} testID="fox-name-save" />
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 16 },
  input: { minHeight: 50, borderRadius: radii.input, paddingHorizontal: 16, borderCurve: 'continuous', outlineStyle: 'none' } as never,
});
