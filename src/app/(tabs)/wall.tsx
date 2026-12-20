/**
 * The Wall (design 25): every dinner you stamped, newest first, and your weeks in a row. Tapping a stamp opens the
 * recipe on that date. Settings open from your initial, top right.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Stamp } from '../../components/brio';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Text';
import { onTabReselect, useTabBarSpace } from '../../navigation/tabs';
import { weeksInRow } from '../../lib/dinnerPlan';
import { dinnerStamp } from '../../lib/stampSeed';
import { useStore } from '../../state/store';
import { color, type } from '../../theme/brio';

export default function Wall() {
  const { profile, cooked, getRecipe } = useStore();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const list = useRef<FlatList>(null);
  useEffect(() => onTabReselect((tab) => tab === 'wall' && list.current?.scrollToOffset({ offset: 0, animated: true })), []);

  const initial = profile.name.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase();
  const name = profile.name.trim().split(/\s+/)[0]?.toLowerCase();
  const dinners = [...cooked].sort((a, b) => b.date.localeCompare(a.date));
  const run = weeksInRow(dinners.map((c) => c.date), new Date()).count;
  const cell = Math.floor((Math.min(width, 700) - 32 - 16) / 3);

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <FlatList
        ref={list}
        data={dinners}
        numColumns={3}
        keyExtractor={(c) => c.date}
        columnWrapperStyle={styles.row}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: tabSpace + 16 }}
        initialNumToRender={15}
        windowSize={7}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.top}>
              {/* In development only: hold the title to open the dev page (restart onboarding there). */}
              <Text style={[type.xl, styles.title]} accessibilityRole="header" onLongPress={__DEV__ ? () => router.push('/dev-brio') : undefined} suppressHighlighting>
                Wall
              </Text>
              <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Settings" style={styles.you} testID="wall-settings">
                {/* No name yet: a person. */}
                {initial ? <Text style={type.button}>{initial}</Text> : <Icon name="person" size={18} color={color.ink} />}
              </Pressable>
            </View>
            {dinners.length > 0 && (
              <View style={styles.stats} testID="wall-stats">
                <View style={styles.stat}>
                  <Text style={type.number}>{dinners.length}</Text>
                  <Text style={[type.footnote, styles.mute]}>{dinners.length === 1 ? 'dinner cooked' : 'dinners cooked'}</Text>
                </View>
                <View style={[styles.stat, styles.line]}>
                  <Text style={type.number}>{run}</Text>
                  <Text style={[type.footnote, styles.mute]}>{run === 1 ? 'week in a row' : 'weeks in a row'}</Text>
                </View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty} testID="wall-empty">
            <View style={styles.hole} />
            <Text style={[type.m, styles.center]}>No stamps yet.</Text>
            <Text style={[type.callout, styles.center, styles.mute]}>Cook a dinner and stamp it. It lands here.</Text>
            <Button label="See tonight’s dinner" onPress={() => router.push('/')} style={{ marginTop: 16, alignSelf: 'stretch' }} />
          </View>
        }
        renderItem={({ item }) => {
          const stamp = dinnerStamp(item);
          const title = getRecipe(item.recipeId)?.title ?? 'Deleted recipe';
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.recipeId, cooked: item.date } })}
              style={[styles.cell, { width: cell }]}
              accessibilityRole="button"
              accessibilityLabel={`${title}, cooked ${stamp.day} ${stamp.month}`}
              testID="wall-stamp">
              <Stamp size={Math.min(cell, 108)} seed={stamp.seed} day={stamp.day} month={stamp.month} ring={name ? `cooked by ${name}` : 'cooked'} />
              <Text style={styles.name} numberOfLines={2}>
                {title}
              </Text>
            </Pressable>
          );
        }}
      />
      <View style={[styles.statusBar, { height: insets.top }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.paper },
  head: { marginBottom: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  you: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1.5, borderTopColor: color.ink },
  stat: { flex: 1 },
  line: { borderLeftWidth: 1, borderLeftColor: color.line, paddingLeft: 12 },
  mute: { color: color.ink2 },
  row: { gap: 8 },
  cell: { alignItems: 'center', marginBottom: 16 },
  name: { marginTop: 4, fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center', color: color.ink },
  empty: { alignItems: 'center', gap: 6, paddingTop: 40 },
  hole: { width: 108, height: 108, borderRadius: 54, borderWidth: 2, borderStyle: 'dashed', borderColor: color.line, marginBottom: 10 },
  center: { textAlign: 'center' },
});
