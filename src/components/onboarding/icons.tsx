/** The answer icons, from design-handoff/source/o1.html. */
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Props = { color: string };
const stroke = (color: string) => ({ stroke: color, strokeWidth: 2, fill: 'none' }) as const;
const box = { width: 22, height: 22, viewBox: '0 0 24 24' } as const;

export const VideoIcon = ({ color }: Props) => (
  <Svg {...box}>
    <Rect x={3} y={4} width={13} height={16} rx={3} fill={color} />
    <Path d="m17 9 4-2.5v11L17 15z" fill={color} />
  </Svg>
);
export const PhoneIcon = ({ color }: Props) => (
  <Svg {...box}>
    <Rect x={6} y={2.5} width={12} height={19} rx={3} {...stroke(color)} />
    <Path d="M10 18.5h4" {...stroke(color)} />
  </Svg>
);
export const GlobeIcon = ({ color }: Props) => (
  <Svg {...box}>
    <Circle cx={12} cy={12} r={9} {...stroke(color)} />
    <Path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" {...stroke(color)} />
  </Svg>
);
export const BookIcon = ({ color }: Props) => (
  <Svg {...box}>
    <Path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5v13c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5v-13ZM12 6v13.5" {...stroke(color)} strokeLinejoin="round" />
  </Svg>
);
export const CardIcon = ({ color }: Props) => (
  <Svg {...box}>
    <Path d="M4 18c3-1 4-6 7-6s2 5 5 5 3-3 4-4M4 21h16" {...stroke(color)} strokeLinecap="round" />
  </Svg>
);

/** The growing stack of saved recipes. Butter on the picked row, ink otherwise. */
export function StackIcon({ layers, color }: { layers: 1 | 2 | 3; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {layers === 3 ? (
        <>
          <Rect x={5} y={16} width={14} height={4.5} rx={1.5} fill={color} />
          <Rect x={4} y={10.5} width={15} height={4.5} rx={1.5} fill={color} opacity={0.75} />
          <Rect x={6} y={5} width={13} height={4.5} rx={1.5} fill={color} opacity={0.5} />
        </>
      ) : (
        <>
          <Rect x={5} y={14} width={14} height={5} rx={1.5} fill={color} />
          {layers === 2 && <Rect x={6} y={8} width={12} height={5} rx={1.5} fill={color} opacity={0.6} />}
        </>
      )}
    </Svg>
  );
}

/** A clock face filled to a quarter, half, three quarters or full. */
export function ClockIcon({ quarters }: { quarters: 1 | 2 | 3 | 4 }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 34 34">
      <Circle cx={17} cy={17} r={14} fill={quarters === 4 ? '#000' : '#fff'} />
      {quarters < 4 && <Path d={['M17 17V3a14 14 0 0 1 14 14z', 'M17 17V3a14 14 0 0 1 0 28z', 'M17 17V3a14 14 0 1 1-14 14z'][quarters - 1]} fill="#000" />}
    </Svg>
  );
}

export const LockIcon = ({ color }: Props) => (
  <Svg width={14} height={16} viewBox="0 0 14 16">
    <Rect x={1.5} y={7} width={11} height={7.5} rx={2} stroke={color} strokeWidth={1.8} fill="none" />
    <Path d="M4 7V5a3 3 0 0 1 6 0v2" stroke={color} strokeWidth={1.8} fill="none" />
  </Svg>
);
export const BookmarkIcon = ({ color, size = 34 }: Props & { size?: number }) => (
  <Svg width={size} height={(size * 14) / 11} viewBox="0 0 11 14">
    <Path d="M0 0h11v14L5.5 10 0 14z" fill={color} />
  </Svg>
);
