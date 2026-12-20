
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';

/**
 * Every icon in the app, as an SF Symbol (iOS) and a Material Symbol (Android and web): one icon set,
 * drawn at one stroke weight (medium) everywhere. Add new icons here so both platforms stay in sync.
 * No "magic" sparkle or star icons: every icon names what it does.
 */
const icons = {
  back: { ios: 'chevron.left', md: 'arrow_back_ios_new' },
  /** A recipe imported from a website (the source badge on cards; the apps use their own logos). */
  sourceWeb: { ios: 'globe', md: 'language' },
  chevronRight: { ios: 'chevron.right', md: 'chevron_right' },
  heart: { ios: 'heart', md: 'favorite' },
  heartFill: { ios: 'heart.fill', md: 'favorite' },
  clock: { ios: 'clock', md: 'schedule' },
  flame: { ios: 'flame', md: 'local_fire_department' },
  person: { ios: 'person.fill', md: 'person' },
  people: { ios: 'person.2', md: 'group' },
  chart: { ios: 'chart.bar', md: 'signal_cellular_alt' },
  /** A goal you aim for (nutrition goals). */
  target: { ios: 'target', md: 'track_changes' },
  /** Money (saving on food). */
  coin: { ios: 'dollarsign.circle', md: 'paid' },
  plus: { ios: 'plus', md: 'add' },
  minus: { ios: 'minus', md: 'remove' },
  check: { ios: 'checkmark', md: 'check' },
  close: { ios: 'xmark', md: 'close' },
  closeCircle: { ios: 'xmark.circle.fill', md: 'cancel' },
  search: { ios: 'magnifyingglass', md: 'search' },
  trash: { ios: 'trash', md: 'delete' },
  cart: { ios: 'cart', md: 'shopping_cart' },
  cartAdd: { ios: 'cart.badge.plus', md: 'add_shopping_cart' },
  calendar: { ios: 'calendar', md: 'calendar_month' },
  fork: { ios: 'fork.knife', md: 'restaurant' },
  book: { ios: 'book', md: 'menu_book' },
  checkCircle: { ios: 'checkmark.circle.fill', md: 'check_circle' },
  info: { ios: 'info.circle.fill', md: 'info' },
  warning: { ios: 'exclamationmark.circle.fill', md: 'error' },
  undo: { ios: 'arrow.uturn.backward', md: 'undo' },
  compass: { ios: 'safari', md: 'explore' },
  bolt: { ios: 'bolt.fill', md: 'bolt' },
  gift: { ios: 'gift.fill', md: 'redeem' },
  bulb: { ios: 'lightbulb.fill', md: 'lightbulb' },
  snowflake: { ios: 'snowflake', md: 'ac_unit' },
  paw: { ios: 'pawprint.fill', md: 'pets' },
  bookmark: { ios: 'bookmark', md: 'bookmark_add' },
  bookmarkFill: { ios: 'bookmark.fill', md: 'bookmark' },
  share: { ios: 'square.and.arrow.up', md: 'share' },
  edit: { ios: 'pencil', md: 'edit' },
  timer: { ios: 'timer', md: 'timer' },
  play: { ios: 'play.fill', md: 'play_arrow' },
  pause: { ios: 'pause.fill', md: 'pause' },
  restart: { ios: 'arrow.counterclockwise', md: 'restart_alt' },
  camera: { ios: 'camera', md: 'photo_camera' },
  link: { ios: 'link', md: 'link' },
  video: { ios: 'video.fill', md: 'videocam' },
  notes: { ios: 'note.text', md: 'notes' },
  dumbbell: { ios: 'dumbbell', md: 'fitness_center' },
  shuffle: { ios: 'shuffle', md: 'shuffle' },
  arrowRight: { ios: 'arrow.right', md: 'arrow_forward' },
  chat: { ios: 'bubble.left', md: 'chat_bubble' },
  pot: { ios: 'frying.pan', md: 'skillet' },
  lock: { ios: 'lock.fill', md: 'lock' },
  crown: { ios: 'crown.fill', md: 'workspace_premium' },
  flag: { ios: 'flag', md: 'flag' },
  trophy: { ios: 'trophy', md: 'emoji_events' },
  flameFill: { ios: 'flame.fill', md: 'local_fire_department' },
  more: { ios: 'ellipsis', md: 'more_horiz' },
  gear: { ios: 'gearshape', md: 'settings' },
  fridge: { ios: 'refrigerator', md: 'kitchen' },
  sun: { ios: 'sun.max.fill', md: 'light_mode' },
  moon: { ios: 'moon.fill', md: 'dark_mode' },
  sort: { ios: 'arrow.up.arrow.down', md: 'swap_vert' },
  sliders: { ios: 'slider.horizontal.3', md: 'tune' },
  sound: { ios: 'speaker.wave.2', md: 'volume_up' },
  chevronDown: { ios: 'chevron.down', md: 'expand_more' },
  paste: { ios: 'doc.on.clipboard', md: 'content_paste' },
  /* Tab bar (redesign) */
  house: { ios: 'house', md: 'home' },
  bookClosed: { ios: 'book.closed', md: 'book' },
  bag: { ios: 'bag', md: 'shopping_bag' },
  list: { ios: 'list.bullet', md: 'format_list_bulleted' },
  /** Brio Pro and locked badges (the owner approved a plain star here). */
  star: { ios: 'star', md: 'star' },
  bell: { ios: 'bell', md: 'notifications' },
  leaf: { ios: 'leaf', md: 'eco' },
  bowl: { ios: 'fork.knife', md: 'ramen_dining' },
} as const satisfies Record<string, { ios: SFSymbol; md: string }>;

export type IconName = keyof typeof icons;

/** The solid version of an outlined icon, for something switched on, earned or selected (`filled`). */
const FILLED: Partial<Record<IconName, SFSymbol>> = {
  heart: 'heart.fill',
  flame: 'flame.fill',
  pot: 'frying.pan.fill',
  cart: 'cart.fill',
  star: 'star.fill',
  trophy: 'trophy.fill',
  book: 'book.fill',
  bookClosed: 'book.closed.fill',
  bag: 'bag.fill',
  house: 'house.fill',
  compass: 'safari.fill',
  bookmark: 'bookmark.fill',
  camera: 'camera.fill',
  clock: 'clock.fill',
  chart: 'chart.bar.fill',
  people: 'person.2.fill',
  leaf: 'leaf.fill',
  bell: 'bell.fill',
  dumbbell: 'dumbbell.fill',
  fridge: 'refrigerator.fill',
  chat: 'bubble.left.fill',
  flag: 'flag.fill',
  gear: 'gearshape.fill',
  coin: 'dollarsign.circle.fill',
};

type Props = {
  name: IconName;
  size?: number;
  color: ColorValue;
  /** On, earned or selected: the solid version (where the symbol has one). */
  filled?: boolean;
  /** The thickest strokes: only for the white icons on badges. */
  heavy?: boolean;
  /** @deprecated Every icon uses the same stroke weight (medium); this is ignored. */
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  style?: StyleProp<ViewStyle>;
};

/** One stroke weight for every icon in the app. */
const WEIGHT = 'medium';

export function Icon({ name, size = 20, color, filled = false, heavy = false, style }: Props) {
  const i = icons[name];
  return (
    <SymbolView
      // Material names are typed narrowly by expo-symbols; ours are verified against its symbol list.
      name={{ ios: (filled && FILLED[name]) || i.ios, android: i.md as never, web: i.md as never }}
      size={size}
      tintColor={color}
      weight={heavy ? 'black' : WEIGHT}
      // The share symbol is taller than it is wide: give it a taller frame so its arrow is never cut off.
      style={[name === 'share' ? { width: size, height: size * 1.3 } : null, style]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
