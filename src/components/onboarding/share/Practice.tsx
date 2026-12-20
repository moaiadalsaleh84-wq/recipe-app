/**
 * 14–18: a pretend video app with the iPhone's share sheet drawn inside Brio. Tapping the lit thing moves on.
 * Everything has a fixed size, so the spotlight's places are worked out, not measured.
 */
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useContext, useMemo, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { COUNTS, FRIENDS, VIDEO } from '../../../data/sharePractice';
import { recipePhotos } from '../../../data/recipePhotos';
import { haptics } from '../../../lib/haptics';
import { color, type } from '../../../theme/brio';
import { ScreenScale } from '../../brio/Screen';
import { Text } from '../../Text';
import { useCanvas } from '../Fit';
import { AppGlyph, Check, LockIcon, RailIcon } from './icons';
import { AppIcon } from './Screens';
import { Spotlight, type Spot } from './Spotlight';

const COACH: [string, string?][] = [
  ['Tap Share on any recipe video', 'It’s the arrow on the right in TikTok, Instagram and YouTube.'],
  ['Swipe the app icons to the end, then tap More'],
  ['Tap Edit at the top right', 'This list is where iPhone keeps the apps you can share to.'],
  ['Find Brio and tap the green +'],
  ['Drag Brio to the top, then tap ✓', 'First in the row means one tap from every app.'],
];

/** Heights of the two pretend sheets, from the bottom. */
const SHARE_SHEET = 520;
const APP_LIST = 544;
/** One app in the share sheet's row. */
const APP = 88;
const ROW = 50;

export function Practice({ step, onNext, onSkip }: { step: number; onNext: () => void; onSkip: () => void }) {
  const { width, height } = useCanvas();
  const insets = useSafeAreaInsets();
  const [swiped, setSwiped] = useState(0);
  const [dropped, setDropped] = useState(false);
  const [dragging, setDragging] = useState(false);

  const sheetTop = height - SHARE_SHEET;
  const listTop = height - APP_LIST;
  let spot: Spot;
  if (step === 1) {
    const cx = width - 34;
    spot = { x: cx - 27, y: height - 212, w: 54, h: 72, touch: { x: cx, y: height - 182 }, tip: { text: 'Tap Share', side: 'left' } };
  } else if (step === 2) {
    const cx = 4 * APP + APP / 2 - swiped;
    spot = { x: cx - 37, y: sheetTop + 214, w: 74, h: 74, r: 20, touch: { x: cx, y: sheetTop + 251 }, tip: { text: 'Tap More', side: 'above' } };
  } else if (step === 3) {
    spot = { x: width - 84, y: listTop + 8, w: 74, h: 48, r: 24, touch: { x: width - 47, y: listTop + 32 }, tip: { text: 'Tap Edit', side: 'below', offset: -40 } };
  } else if (step === 4) {
    spot = { x: 22, y: listTop + 342, w: 38, h: 38, r: 19, touch: { x: 41, y: listTop + 361 }, tip: { text: 'Tap + next to Brio', side: 'below', offset: 60 } };
  } else if (!dropped) {
    spot = { x: 12, y: listTop + 92, w: width - 24, h: 150, r: 18, tip: { text: 'Hold the lines, drag up', side: 'below', offset: 60 } };
  } else {
    spot = { x: 14, y: listTop + 12, w: 40, h: 40, r: 20, touch: { x: 34, y: listTop + 32 }, tip: { text: 'Tap ✓', side: 'below' } };
  }

  const [title, sub] = COACH[step - 1];
  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <Video dim={step === 1 ? 0 : step === 2 ? 0.4 : 0.5} />
      {step === 1 && <Feed onShare={onNext} />}
      {step === 2 && <ShareSheet onSwipe={setSwiped} onMore={onNext} />}
      {step >= 3 && <AppList step={step} dropped={dropped} onDrop={() => setDropped(true)} onDragging={setDragging} onNext={onNext} />}
      {!dragging && <Spotlight spot={spot} width={width} height={height} />}
      {step === 5 && !dropped && !dragging && <DragHint top={listTop} width={width} />}
      <View style={[styles.coach, { top: insets.top + 11 }]}>
        <View style={styles.coachRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{`Practice · ${step} of 5`}</Text>
          </View>
          <Pressable onPress={onSkip} hitSlop={12} accessibilityRole="button" testID="share-skip">
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>
        <Text style={[type.m, styles.coachTitle]} accessibilityRole="header">
          {title}
        </Text>
        {!!sub && <Text style={[type.callout, styles.coachSub]}>{sub}</Text>}
        <View style={styles.steps}>
          {COACH.map((c, i) => (
            <View key={c[0]} style={[styles.stepBar, i < step && { backgroundColor: color.ink }]} />
          ))}
        </View>
      </View>
      {step <= 2 && (
        <View style={styles.safe}>
          <LockIcon tint={step === 1 ? 'rgba(255,255,255,0.75)' : '#8A8A8E'} />
          <Text style={[styles.safeText, step === 2 && { color: '#8A8A8E' }]}>Practice mode. Nothing is shared.</Text>
        </View>
      )}
    </View>
  );
}

function Video({ dim }: { dim: number }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={recipePhotos['cheesy-baked-penne'].card} contentFit="cover" contentPosition={{ left: '60%' }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'transparent', 'rgba(0,0,0,0.7)']} locations={[0, 0.16, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
    </View>
  );
}

function Avatar({ size }: { size: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{VIDEO.initial}</Text>
    </View>
  );
}

function Feed({ onShare }: { onShare: () => void }) {
  return (
    <>
      <View style={styles.rail}>
        <View style={styles.railItem}>
          <Avatar size={44} />
        </View>
        {(['heart', 'comment', 'save'] as const).map((n, i) => (
          <View key={n} style={styles.railItem}>
            <RailIcon name={n} />
            <Text style={styles.railText}>{[COUNTS.likes, COUNTS.comments, COUNTS.saves][i]}</Text>
          </View>
        ))}
        <Pressable onPress={onShare} hitSlop={12} style={styles.railItem} accessibilityRole="button" accessibilityLabel="Share" testID="share-share">
          <RailIcon name="share" />
          <Text style={styles.railText}>Share</Text>
        </Pressable>
      </View>
      <View style={styles.caption}>
        <View style={styles.user}>
          <Avatar size={30} />
          <Text style={styles.userText}>{VIDEO.user}</Text>
        </View>
        <Text style={styles.captionText}>{VIDEO.caption}</Text>
      </View>
    </>
  );
}

function AppTile({ name, label, colors, onPress }: { name: 'messages' | 'mail' | 'notes' | 'reminders' | 'more'; label: string; colors: [string, string]; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.app} accessibilityRole="button" accessibilityLabel={label} testID={`share-${name}`}>
      <LinearGradient colors={colors} style={[styles.appTile, colors[0] === '#FFFFFF' && styles.appEdge]}>
        <AppGlyph name={name} />
      </LinearGradient>
      <Text style={styles.appText}>{label}</Text>
    </Pressable>
  );
}

function ShareSheet({ onSwipe, onMore }: { onSwipe: (x: number) => void; onMore: () => void }) {
  return (
    <View style={[styles.sheet, { height: SHARE_SHEET }]}>
      <View style={styles.grab} />
      <View style={styles.head}>
        <Image source={recipePhotos['cheesy-baked-penne'].square} style={styles.thumb} />
        <View>
          <Text style={styles.headTitle}>{VIDEO.title}</Text>
          <Text style={styles.headSub}>{`${VIDEO.user} · Video`}</Text>
        </View>
        <View style={styles.close}>
          <AppGlyph name="close" />
        </View>
      </View>
      <View style={styles.people}>
        {FRIENDS.map(([name, tint]) => (
          <View key={name} style={styles.person}>
            <View style={[styles.face, { backgroundColor: tint }]}>
              <Text style={styles.faceText}>{name[0]}</Text>
            </View>
            <Text style={styles.appText}>{name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.apps}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false} scrollEventThrottle={16} onScroll={(e) => onSwipe(e.nativeEvent.contentOffset.x)} testID="share-apps">
          <AppTile name="messages" label="Messages" colors={['#5BF675', '#28CA42']} />
          <AppTile name="mail" label="Mail" colors={['#1E9BFF', '#1168F0']} />
          <AppTile name="notes" label="Notes" colors={['#FFFFFF', '#FFFFFF']} />
          <AppTile name="reminders" label="Reminders" colors={['#FFFFFF', '#FFFFFF']} />
          <AppTile name="more" label="More" colors={['#FFFFFF', '#FFFFFF']} onPress={onMore} />
        </ScrollView>
      </View>
      <View style={styles.acts}>
        <View style={styles.act}>
          <Text style={styles.actText}>Copy link</Text>
          <AppGlyph name="copy" />
        </View>
        <View style={[styles.act, styles.actLine]}>
          <Text style={styles.actText}>Save video</Text>
          <AppGlyph name="download" />
        </View>
      </View>
    </View>
  );
}

const BLANK = { backgroundColor: color.paper, boxShadow: 'inset 0px 0px 0px 0.5px #ccc' };

function Sign({ plus, onPress }: { plus?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} hitSlop={14} style={[styles.sign, { backgroundColor: plus ? '#34C759' : '#FF3B30' }]} accessibilityRole="button" accessibilityLabel={plus ? 'Add' : 'Remove'} testID={onPress ? 'share-add' : undefined}>
      {plus ? <Text style={styles.plus}>+</Text> : <View style={styles.minus} />}
    </Pressable>
  );
}

function Row({ icon, label, lead, trail, bold, line = true }: { icon: ReactNode; label: string; lead?: ReactNode; trail?: ReactNode; bold?: boolean; line?: boolean }) {
  return (
    <View style={styles.row}>
      {line && <View style={styles.rowLine} />}
      {lead}
      {icon}
      <Text style={[styles.actText, bold && styles.bold]}>{label}</Text>
      {!!trail && <View style={styles.trail}>{trail}</View>}
    </View>
  );
}

const Grip = () => (
  <View style={styles.grip}>
    <View style={styles.gripLine} />
    <View style={styles.gripLine} />
    <View style={styles.gripLine} />
  </View>
);
const Toggle = () => (
  <View style={styles.toggle}>
    <View style={styles.knob} />
  </View>
);
const Square = ({ tint }: { tint?: string }) => <View style={[styles.icon, tint ? { backgroundColor: tint } : BLANK]} />;
const Brio = () => <AppIcon size={32} />;

/** 16–18: the list iPhone shows behind "More", then in edit mode, then with Brio being dragged to the top. */
function AppList({ step, dropped, onDrop, onDragging, onNext }: { step: number; dropped: boolean; onDrop: () => void; onDragging: (v: boolean) => void; onNext: () => void }) {
  const editing = step >= 4;
  const lifted = step === 5;
  const lead = (plus?: boolean) => (editing ? <Sign plus={plus} /> : undefined);
  const trail = (on?: boolean) => (!editing ? undefined : on ? <Grip /> : <Toggle />);
  return (
    <View style={[styles.sheet, styles.list, { height: APP_LIST }]}>
      <View style={styles.nav}>
        {editing ? (
          <Pressable onPress={onNext} disabled={!(lifted && dropped)} hitSlop={12} style={styles.tick} accessibilityRole="button" accessibilityLabel="Done" testID="share-done">
            <Check size={16} />
          </Pressable>
        ) : (
          <View style={styles.navSide} />
        )}
        <Text style={styles.navTitle}>Apps</Text>
        {editing ? (
          <View style={styles.navSide} />
        ) : (
          <Pressable onPress={onNext} style={styles.edit} accessibilityRole="button" testID="share-edit">
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        )}
      </View>
      <Text style={styles.section}>Favourites</Text>
      <View style={[styles.group, lifted && styles.open]}>
        {lifted && (
          <View style={styles.drop}>
            {!dropped && (
              <View style={styles.dropHere}>
                <Text style={styles.dropText}>Drop here</Text>
              </View>
            )}
          </View>
        )}
        <Row line={lifted} icon={<Square tint="#35D14E" />} label="Messages" lead={lead()} trail={trail(true)} />
        <Row icon={<Square tint="#1579F5" />} label="Mail" lead={lead()} trail={trail(true)} />
        {lifted && <Dragged dropped={dropped} onDrop={onDrop} onDragging={onDragging} />}
      </View>
      <Text style={[styles.section, styles.second]}>Suggestions</Text>
      <View style={styles.group}>
        <Row line={false} icon={<Square />} label="Notes" lead={lead(true)} trail={trail()} />
        <Row icon={<Square />} label="Reminders" lead={lead(true)} trail={trail()} />
        {!lifted && <Row icon={<Brio />} label="Brio" bold={editing} lead={editing ? <Sign plus onPress={onNext} /> : undefined} trail={trail()} />}
        {!lifted && <Row icon={<Square tint="#E6E6EB" />} label="Books" lead={lead(true)} trail={trail()} />}
      </View>
    </View>
  );
}

/** Brio's row, lifted: drag it up onto the empty place. */
function Dragged({ dropped, onDrop, onDragging }: { dropped: boolean; onDrop: () => void; onDragging: (v: boolean) => void }) {
  // The finger moves in screen points; the page may be shrunk to fit.
  const scale = useContext(ScreenScale);
  const y = useSharedValue(0);
  const pan = useMemo(() => {
    const top = -88;
    const settle = (dy: number) => {
      onDragging(false);
      const made = dy / scale < top / 2;
      y.set(withTiming(made ? top : 0, { duration: 180 }));
      if (made) {
        haptics.medium();
        onDrop();
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !dropped,
      onPanResponderGrant: () => {
        haptics.select();
        onDragging(true);
      },
      onPanResponderMove: (_, g) => y.set(Math.max(top, Math.min(20, g.dy / scale))),
      onPanResponderRelease: (_, g) => settle(g.dy),
      onPanResponderTerminate: () => settle(0),
      onPanResponderTerminationRequest: () => false,
    });
  }, [dropped, onDrop, onDragging, scale, y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: '-1.2deg' }] }));
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[styles.dragged, moved]}
      accessible
      accessibilityLabel="Brio. Drag to the top"
      // VoiceOver can't drag: a double tap moves it up.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => {
        y.set(-88);
        onDrop();
      }}
      testID="share-drag">
      <Sign />
      <Brio />
      <Text style={[styles.actText, styles.bold]}>Brio</Text>
      <View style={styles.trail}>
        <Grip />
      </View>
    </Animated.View>
  );
}

/** The arrow and the finger on the lines. */
function DragHint({ top, width }: { top: number; width: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.hint]}>
      <Svg width={24} height={76} viewBox="0 0 24 76" fill="none" stroke={color.butter} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', left: width - 90, top: top + 118 }}>
        <Path d="M12 72V8M3 15 12 5l9 10" />
      </Svg>
      <View style={[styles.finger, { left: width - 65, top: top + 187 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.ink },
  bold: { fontWeight: '600' },
  coach: { position: 'absolute', left: 12, right: 12, backgroundColor: color.paper, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 16, boxShadow: '0px 18px 40px -12px rgba(0,0,0,0.45)' },
  coachRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: color.butter, justifyContent: 'center' },
  pillText: { ...type.caption, fontWeight: '700' },
  skip: { ...type.footnote, fontWeight: '700', color: color.ink2 },
  coachTitle: { marginTop: 10, lineHeight: 24 },
  coachSub: { color: color.ink2, marginTop: 4 },
  steps: { flexDirection: 'row', gap: 4, marginTop: 14 },
  stepBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.fill },
  safe: { position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  safeText: { ...type.footnote, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },

  rail: { position: 'absolute', right: 12, bottom: 150, width: 44, alignItems: 'center', gap: 18 },
  railItem: { alignItems: 'center', gap: 3 },
  railText: { ...type.caption, lineHeight: 15, fontWeight: '700', color: color.paper },
  avatar: { backgroundColor: '#E0567A', borderWidth: 2, borderColor: color.paper, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: color.paper, fontWeight: '700' },
  caption: { position: 'absolute', left: 16, right: 84, bottom: 120, gap: 6 },
  user: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userText: { ...type.callout, fontWeight: '700', color: color.paper },
  captionText: { fontSize: 14, lineHeight: 19, color: color.paper },

  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#F2F2F7', borderTopLeftRadius: 38, borderTopRightRadius: 38 },
  grab: { width: 36, height: 5, borderRadius: 3, backgroundColor: '#C7C7CC', alignSelf: 'center', marginTop: 10, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, height: 66, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: '#D1D1D6' },
  thumb: { width: 52, height: 52, borderRadius: 12 },
  headTitle: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: color.ink },
  headSub: { fontSize: 13, lineHeight: 18, color: '#8A8A8E' },
  close: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#E3E3E8', alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  people: { flexDirection: 'row', height: 111, paddingTop: 14, paddingHorizontal: 6, borderBottomWidth: 0.5, borderBottomColor: '#D1D1D6', overflow: 'hidden' },
  person: { width: 94, alignItems: 'center', gap: 6 },
  face: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  faceText: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: color.paper },
  apps: { height: 112, paddingTop: 16 },
  app: { width: APP, alignItems: 'center', gap: 6 },
  appTile: { width: 62, height: 62, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  appEdge: { boxShadow: 'inset 0px 0px 0px 0.5px #ddd' },
  appText: { fontSize: 11.5, lineHeight: 14, color: '#3C3C43' },
  acts: { marginHorizontal: 16, backgroundColor: color.paper, borderRadius: 14, overflow: 'hidden' },
  act: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  actLine: { borderTopWidth: 0.5, borderTopColor: '#D1D1D6' },
  actText: { fontSize: 16, lineHeight: 21, color: color.ink },

  list: { backgroundColor: '#F2F2F7' },
  nav: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  navSide: { width: 62 },
  navTitle: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: color.ink },
  edit: { width: 62, height: 36, borderRadius: 18, backgroundColor: color.paper, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 3px rgba(0,0,0,0.08)' },
  editText: { fontSize: 16, lineHeight: 21, fontWeight: '500', color: color.ink },
  tick: { width: 36, height: 36, marginRight: 26, borderRadius: 18, backgroundColor: '#FF9500', alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 13, lineHeight: 16, color: '#6D6D72', paddingTop: 10, paddingBottom: 6, paddingHorizontal: 32 },
  second: { marginTop: 8 },
  group: { marginHorizontal: 16, backgroundColor: color.paper, borderRadius: 14, overflow: 'hidden' },
  open: { overflow: 'visible' },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  rowLine: { position: 'absolute', top: 0, left: 62, right: 0, borderTopWidth: 0.5, borderTopColor: '#D1D1D6' },
  icon: { width: 32, height: 32, borderRadius: 8 },
  trail: { marginLeft: 'auto' },
  sign: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  plus: { color: color.paper, fontSize: 17, lineHeight: 20, fontWeight: '700' },
  minus: { width: 10, height: 2, borderRadius: 1, backgroundColor: color.paper },
  grip: { width: 20, gap: 3 },
  gripLine: { height: 1.6, borderRadius: 1, backgroundColor: '#C7C7CC' },
  toggle: { width: 51, height: 31, borderRadius: 16, backgroundColor: '#E9E9EA' },
  knob: { position: 'absolute', left: 2, top: 2, width: 27, height: 27, borderRadius: 14, backgroundColor: color.paper, boxShadow: '0px 2px 4px rgba(0,0,0,0.2)' },
  drop: { height: ROW, backgroundColor: '#E9F7EE', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  dropHere: { position: 'absolute', left: 10, right: 10, top: 6, bottom: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: '#34C759', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dropText: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: color.basil },
  dragged: { position: 'absolute', left: 4, right: 4, top: 88, height: 54, borderRadius: 14, backgroundColor: color.paper, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, boxShadow: '0px 18px 30px -8px rgba(0,0,0,0.5)' },
  hint: { pointerEvents: 'none' },
  finger: { position: 'absolute', width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.14)', boxShadow: '0px 0px 0px 2px rgba(0,0,0,0.55), 0px 0px 0px 12px rgba(255,210,63,0.35)' },
});
