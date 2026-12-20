import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color } from '../../../theme/brio';

export function Check({ size, tint = '#fff' }: { size: number; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Path d="m3 7.3 2.6 2.6L11 4.5" stroke={tint} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function CheckDot({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.basil, alignItems: 'center', justifyContent: 'center' }}>
      <Check size={size * 0.6} />
    </View>
  );
}

const RAIL = {
  heart: 'M12 21s-8-5.3-8-11a4.7 4.7 0 0 1 8-3.3A4.7 4.7 0 0 1 20 10c0 5.7-8 11-8 11Z',
  comment: 'M12 3c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-.9 0-1.8-.1-2.6-.3L4.5 20l1.2-3.6C4 15 3 12.9 3 10.6 3 6.4 7 3 12 3Z',
  save: 'M6 3h12v18l-6-4-6 4V3Z',
  share: 'M13 4.5V9C6.5 9 3.5 13 3 19c2-3 5-4.5 10-4.5V19l8-7.2-8-7.3Z',
};

export function RailIcon({ name }: { name: keyof typeof RAIL }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 24 24">
      <Path d={RAIL[name]} fill="#fff" />
    </Svg>
  );
}

export function LockIcon({ tint }: { tint: string }) {
  return (
    <Svg width={12} height={14} viewBox="0 0 14 16" fill="none" stroke={tint} strokeWidth={1.8}>
      <Rect x={1.5} y={7} width={11} height={7.5} rx={2} />
      <Path d="M4 7V5a3 3 0 0 1 6 0v2" />
    </Svg>
  );
}

/** The app pictures in the pretend share sheet. */
export function AppGlyph({ name }: { name: 'messages' | 'mail' | 'notes' | 'reminders' | 'more' | 'copy' | 'download' | 'close' }) {
  if (name === 'messages')
    return (
      <Svg width={34} height={32} viewBox="0 0 24 22" fill="#fff">
        <Path d="M12 2c5.5 0 10 3.6 10 8s-4.5 8-10 8c-1 0-2-.1-2.9-.4L4 20l1.3-3.7C3.3 14.9 2 12.6 2 10c0-4.4 4.5-8 10-8Z" />
      </Svg>
    );
  if (name === 'mail')
    return (
      <Svg width={34} height={26} viewBox="0 0 24 18" fill="none" stroke="#fff" strokeWidth={1.8}>
        <Rect x={1.5} y={1.5} width={21} height={15} rx={2.5} />
        <Path d="m2 3 10 7.5L22 3" />
      </Svg>
    );
  if (name === 'notes')
    return (
      <Svg width={34} height={34} viewBox="0 0 24 24">
        <Rect x={3} y={3} width={18} height={6} rx={3} fill="#FFCC00" />
        <Path d="M6 12h12M6 15h12M6 18h8" stroke="#ccc" strokeWidth={1.2} />
      </Svg>
    );
  if (name === 'reminders')
    return (
      <Svg width={30} height={30} viewBox="0 0 24 24">
        <Circle cx={5} cy={7} r={2} fill="#FF3B30" />
        <Circle cx={5} cy={13} r={2} fill="#007AFF" />
        <Circle cx={5} cy={19} r={2} fill="#FF9500" />
        <Path d="M10 7h11M10 13h11M10 19h11" stroke="#ccc" strokeWidth={1.4} />
      </Svg>
    );
  if (name === 'more')
    return (
      <Svg width={30} height={8} viewBox="0 0 30 8" fill="#3A3A3C">
        <Circle cx={4} cy={4} r={3.2} />
        <Circle cx={15} cy={4} r={3.2} />
        <Circle cx={26} cy={4} r={3.2} />
      </Svg>
    );
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none" stroke={name === 'close' ? '#6D6D72' : '#000'} strokeWidth={name === 'close' ? 2.2 : 1.6} strokeLinecap="round">
      {name === 'copy' && <Path d="M8 6h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM14 6V4.5A1.5 1.5 0 0 0 12.5 3h-8A1.5 1.5 0 0 0 3 4.5v8A1.5 1.5 0 0 0 4.5 14H6" />}
      {name === 'download' && <Path d="M10 3v10M6 9l4 4 4-4M4 17h12" />}
      {name === 'close' && <Path d="m6 6 8 8M14 6l-8 8" />}
    </Svg>
  );
}
