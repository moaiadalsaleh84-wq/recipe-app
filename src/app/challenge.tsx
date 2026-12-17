/**
 * Challenge complete (redesign 08): 5 of 5 dinners this week. The fox with his #1 foam finger in a
 * soft glow, the pink bar fills the last stretch, and "Claim reward" adds +100 XP, the Weeknight
 * Hero badge and (often) a new level, all shown right here (so no extra pop-ups follow).
 * Opened from Finished / Streak right after the 5th dinner, or from the challenge card on Home.
 */
import { Chip } from '../components/ui/Chip';
import { IconButton } from '../components/ui/IconButton';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { Mascot } from '../components/mascot/Fox';
import { Bar, Glow, MonoLabel, PopIn } from '../components/night';
import { Text } from '../components/Text';
import { haptics } from '../lib/haptics';
import { BADGES, XP, levelFor } from '../lib/progress';
import { playSound } from '../lib/sounds';
import { useStats } from '../state/stats';
import { useStore } from '../state/store';
import { roles, typography, useTheme } from '../theme';
import { Button } from '../components/ui/Button';
import { SwipeDown } from '../components/SwipeDown';

const HERO = 'weeknight-hero';

export default function ChallengeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const stats = useStats();
  const { fun, claimChallenge, unlockBadges, setLastLevel } = useStore();
  const [claimedNow, setClaimedNow] = useState(false);
  const claimed = stats.challengeClaimed;
  const hasBadge = fun.badges.includes(HERO);
  // What claiming adds: 100 XP, plus the badge's 25 the first time.
  const after = levelFor(stats.xp + (claimed ? 0 : XP.challenge + (hasBadge ? 0 : XP.badge)));
  const home = () => (router.canDismiss() ? router.dismissAll() : router.replace('/'));

  useEffect(() => {
    // Only when it's really done; otherwise there's nothing to show here.
    if (!stats.challenge.complete) home();
    else {
      haptics.success();
      playSound('celebrate');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const claim = () => {
    // The badge and the new level are celebrated on this screen, so record them here: the app's
    // badge and level pop-ups then have nothing left to show.
    claimChallenge(stats.weekKey);
    if (!hasBadge && BADGES.some((b) => b.id === HERO)) unlockBadges([HERO]);
    setLastLevel(after.level);
    setClaimedNow(true);
    haptics.success();
    playSound('celebrate');
    setTimeout(home, 1100);
  };

  const fox = Math.round(Math.min(230, height * 0.27));
  return (
    <SwipeDown onClose={home}>
    <View style={{ flex: 1, backgroundColor: roles.brand, paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) + 8, paddingHorizontal: 20 }}>
      <StatusBar style="light" animated />
      <LinearGradient colors={[roles.brand, roles.brandPressed]} style={StyleSheet.absoluteFill} />
      <ConfettiBurst count={40} />
      {claimedNow && <ConfettiBurst count={28} />}
      <IconButton icon="close" label="Close" onPress={home} />
      <View style={{ alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
        <Glow size={fox * 1.5} color={roles.foxCircle} opacity={0.9} />
        <Mascot pose="champion" size={fox} mood="lively" entrance="drop" delay={120} shadow testID="challenge-fox" />
      </View>
      <MonoLabel color={roles.onBrand} style={{ textAlign: 'center', marginTop: 20 }}>{`Week ${stats.week} · Challenge complete`}</MonoLabel>
      <Text style={[t.type.display, styles.center, { color: roles.onBrand, marginTop: 12, ...typography.display }]} accessibilityRole="header">
        {`${stats.challenge.goal} of ${stats.challenge.goal} dinners.\nKitchen legend.`}
      </Text>
      <Text style={[t.type.headline, styles.center, { color: roles.onBrand, marginTop: 12, paddingHorizontal: 8 }, t.noWidows.style]} {...t.noWidows.props}>
        That’s five nights you didn’t order takeout. I’m framing this.
      </Text>
      <Bar value={1} color={roles.onBrand} track={roles.brandPressed} height={12} delay={250} style={{ marginTop: 24 }} />
      <View style={styles.chips}>
        <PopIn delay={500}>
          <Chip label={`+${XP.challenge} XP`} />
        </PopIn>
        <PopIn delay={600}>
          <Chip label="Weeknight hero badge" />
        </PopIn>
        <PopIn delay={700}>
          <Chip label={`Level ${after.level}`} />
        </PopIn>
      </View>
      <View style={{ flex: 1 }} />
      {claimed && !claimedNow ? <Button kind="secondary" label="Done" onPress={home} /> : <Button kind="secondary" label={claimedNow ? 'Claimed!' : 'Claim reward'} onPress={claim} disabled={claimedNow} testID="claim-reward" />}
    </View>
    </SwipeDown>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 16 },
});
