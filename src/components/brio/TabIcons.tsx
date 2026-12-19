/** The tab bar's icons, from design-handoff/source/kit.js. */
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Props = { color: string };
const svg = { width: 26, height: 26, viewBox: '0 0 26 26', fill: 'none' } as const;
const line = (color: string) => ({ stroke: color, strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;

export const TodayIcon = ({ color }: Props) => (
  <Svg {...svg}>
    <Circle cx={13} cy={14} r={8.5} {...line(color)} />
    <Circle cx={13} cy={14} r={4} {...line(color)} />
    <Path d="M4.5 3.5v5M21.5 3.5v5" {...line(color)} />
  </Svg>
);
export const RecipesIcon = ({ color }: Props) => (
  <Svg {...svg}>
    <Path d="M5.5 5h11.5a3 3 0 0 1 3 3v13.5H8.5a3 3 0 0 1-3-3V5Z" {...line(color)} />
    <Path d="M5.5 18.5a3 3 0 0 1 3-3H20" {...line(color)} />
  </Svg>
);
export const ListIcon = ({ color }: Props) => (
  <Svg {...svg}>
    <Rect x={4.5} y={4} width={17} height={18} rx={4} {...line(color)} />
    <Path d="m8.5 10.5 2 2 3.5-3.5M8.5 17h9" {...line(color)} />
  </Svg>
);
export const WallIcon = ({ color }: Props) => (
  <Svg {...svg}>
    {[8.5, 17.5].flatMap((y) => [8.5, 17.5].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={4} {...line(color)} />))}
  </Svg>
);
export const PlusIcon = ({ color }: Props) => (
  <Svg {...svg}>
    <Path d="M13 4v18M4 13h18" stroke={color} strokeWidth={3.4} strokeLinecap="round" />
  </Svg>
);
