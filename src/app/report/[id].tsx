/**
 * Report a Discover recipe: wrong recipe, not food, or "I'm the creator and want this removed".
 * Only the reason is sent. The recipe is hidden for everyone until the owner reviews it.
 */
import { OptionRow } from '../../components/ui/OptionRow';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FitSheet } from '../../components/FitSheet';
import { PageHeader } from '../../components/PageHeader';
import { Text } from '../../components/Text';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui';
import { REPORT_LABELS, discoverReport, type ReportReason } from '../../lib/discoverApi';
import { haptics } from '../../lib/haptics';
import { useTheme } from '../../theme';

const REASONS: ReportReason[] = ['wrong_recipe', 'not_food', 'creator'];

export default function ReportScreen() {
  const t = useTheme();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const send = async () => {
    if (!reason || !id) return;
    setBusy(true);
    const res = await discoverReport(id, reason);
    setBusy(false);
    if (!res.ok) return toast({ message: res.message, tone: 'warning' });
    haptics.success();
    toast({ message: 'Thanks! Hidden while we check.', icon: 'check' });
    close();
  };

  return (
    <FitSheet header={<PageHeader title="Report this recipe" mode="cancel" inSheet />} contentStyle={styles.content} footer={<Button label="Send report" onPress={() => void send()} loading={busy} disabled={!reason} />} testID="report-sheet">
        <Text style={[t.type.callout, { color: t.c.ink2, marginBottom: 12 }]}>What’s wrong? We hide it from Discover until we’ve checked.</Text>
        <View style={{ gap: 12 }} accessibilityRole="radiogroup">
          {REASONS.map((r) => (
            <OptionRow key={r} label={REPORT_LABELS[r]} selected={reason === r} onPress={() => setReason(r)} testID={`report-${r}`} />
          ))}
        </View>
    </FitSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16 },
});
