/**
 * A milestone stamp (lib/milestones), drawn with react-native-svg in stamp ink: every one has its own shape and mark.
 * Locked ones are only the faint outline (the shape, nothing inside).
 */
import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import type { MilestoneId } from '../../lib/milestones';
import { color } from '../../theme/brio';
import { DESIGNS, polygon, star } from './milestoneShapes';

const FONT = 'BrioDisplay-ExtraBold';
/** Small fixed turns, so a row of stamps looks pressed by hand. */
const TURN: Record<MilestoneId, number> = {
  'first-dinner': -6,
  'dinners-5': 5,
  'dinners-10': -4,
  'dinners-25': 7,
  'dinners-50': -5,
  'first-rescue': 4,
  'rescues-5': -7,
  'full-week': 6,
};
const LINE = 2.4;
const POT =
  'M4.500 11.500H19.500V17.200a3 3 0 0 1-3 3H7.500a3 3 0 0 1-3-3ZM3.500 11.500H20.500M10.500 11.500V10H13.500V11.500M4.500 14H2.500M19.500 14H21.500M8.500 8C8.500 6.500 10 6.500 10 5M14 8C14 6.500 15.500 6.500 15.500 5';

const Label = ({ y, size = 9, children }: { y: number; size?: number; children: string }) => (
  <SvgText stroke="none" x={50} y={y} fontSize={size} fontFamily={FONT} fill={color.tomato} textAnchor="middle" letterSpacing={0.6}>
    {children}
  </SvgText>
);
const Big = ({ y, size, children }: { y: number; size: number; children: string }) => (
  <SvgText stroke="none" x={50} y={y} fontSize={size} fontFamily={FONT} fill={color.tomato} textAnchor="middle">
    {children}
  </SvgText>
);

/** What is inside each stamp. */
function Inside({ id }: { id: MilestoneId }) {
  switch (id) {
    case 'first-dinner':
      return (
        <>
          <Circle cx={50} cy={50} r={39.5} strokeWidth={1.2} />
          <G transform="translate(33 22) scale(1.4)" strokeWidth={1.7}>
            <Path d={POT} />
          </G>
          <Label y={76} size={12}>
            FIRST
          </Label>
        </>
      );
    case 'dinners-5':
      return (
        <>
          <Circle cx={50} cy={50} r={30} strokeWidth={1.2} />
          <Big y={60} size={40}>
            5
          </Big>
          <Label y={74}>DINNERS</Label>
        </>
      );
    case 'dinners-10':
      return (
        <>
          <Path d={polygon(8, 38, 22.5)} strokeWidth={1.2} />
          <Big y={58} size={34}>
            10
          </Big>
          <Label y={72}>DINNERS</Label>
        </>
      );
    case 'dinners-25':
      return (
        <>
          <Circle cx={50} cy={50} r={29} strokeWidth={1.2} />
          <Big y={58} size={30}>
            25
          </Big>
          <Label y={70} size={8}>
            DINNERS
          </Label>
        </>
      );
    case 'dinners-50':
      return (
        <>
          <Circle cx={50} cy={50} r={41} strokeWidth={1.2} strokeDasharray="1.5 3.2" />
          <Circle cx={50} cy={50} r={32} strokeWidth={1.2} />
          <G transform="translate(0 -1)">
            <Path d={star(5, 7, 3)} transform="translate(0 -26)" fill={color.tomato} />
          </G>
          <Big y={57} size={30}>
            50
          </Big>
          <Label y={69} size={8}>
            DINNERS
          </Label>
        </>
      );
    case 'first-rescue':
      return (
        <>
          <Path d={polygon(6, 39, 0)} strokeWidth={1.2} />
          <Path d={star(4, 16, 4.5)} transform="translate(0 -6)" fill={color.tomato} />
          <Circle cx={30} cy={30} r={1.6} fill={color.tomato} stroke="none" />
          <Circle cx={72} cy={28} r={1.3} fill={color.tomato} stroke="none" />
          <Circle cx={70} cy={60} r={1.6} fill={color.tomato} stroke="none" />
          <Circle cx={28} cy={58} r={1.2} fill={color.tomato} stroke="none" />
          <Label y={76} size={10}>
            RESCUED
          </Label>
        </>
      );
    case 'rescues-5':
      return (
        <>
          <Circle cx={50} cy={50} r={27} strokeWidth={1.2} />
          <Big y={58} size={32}>
            5
          </Big>
          <Label y={70} size={8}>
            RESCUED
          </Label>
          {/* The rosette's two ribbon tails. */}
          <Path d="M38 84 L34 98 L42 94 L46 98 L47 85" strokeWidth={LINE * 0.8} />
          <Path d="M62 84 L66 98 L58 94 L54 98 L53 85" strokeWidth={LINE * 0.8} />
        </>
      );
    case 'full-week':
      return (
        <>
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 7 - Math.PI / 2;
            return <Circle key={i} cx={50 + 36 * Math.cos(a)} cy={50 + 36 * Math.sin(a)} r={3.4} fill={color.tomato} stroke="none" />;
          })}
          <Path d="M38 47 L47 56 L63 38" strokeWidth={4} />
          <Label y={76} size={10}>
            FULL WEEK
          </Label>
        </>
      );
  }
}

type Props = {
  id: MilestoneId;
  size: number;
  /** Not earned yet: only the faint outline. */
  locked?: boolean;
};

export const MilestoneStamp = memo(function MilestoneStamp({ id, size, locked }: Props) {
  const design = DESIGNS[id];
  const ink = locked ? color.ink : color.tomato;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <G transform={`rotate(${locked ? 0 : TURN[id]} 50 50)`} stroke={ink} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" opacity={locked ? 0.2 : 1}>
          {design.outline.kind === 'circle' ? (
            <Circle cx={50} cy={50} r={design.outline.r} strokeDasharray={locked ? '3 4' : undefined} />
          ) : (
            <Path d={design.outline.d} strokeDasharray={locked ? '3 4' : undefined} />
          )}
          {!locked && <Inside id={id} />}
        </G>
      </Svg>
    </View>
  );
});
