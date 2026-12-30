/** The outlines of the milestone stamps, in a 100 × 100 box. Plain path strings, so they can be tested. */
const f = (n: number) => Math.round(n * 100) / 100;
const pt = (r: number, a: number) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)] as const;

/** A regular polygon: `n` corners at radius `r`, the first at `turn` degrees from the top. */
export function polygon(n: number, r: number, turn = 0): string {
  const pts = Array.from({ length: n }, (_, i) => pt(r, ((turn - 90) * Math.PI) / 180 + (i * 2 * Math.PI) / n));
  return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
}

/** A star: `n` points between radius `inner` and `outer`. */
export function star(n: number, outer: number, inner: number, turn = 0): string {
  const pts = Array.from({ length: n * 2 }, (_, i) => pt(i % 2 ? inner : outer, ((turn - 90) * Math.PI) / 180 + (i * Math.PI) / n));
  return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
}

/** A scalloped circle: `n` round bumps around radius `r`. */
export function scallop(n: number, r: number, bump: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i * 2 * Math.PI) / n - Math.PI / 2;
    const a1 = ((i + 1) * 2 * Math.PI) / n - Math.PI / 2;
    const [x0, y0] = pt(r, a0);
    const [x1, y1] = pt(r, a1);
    const [cx, cy] = pt(r + bump * 2, (a0 + a1) / 2);
    d += `${i === 0 ? 'M' : 'L'}${f(x0)} ${f(y0)}Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;
  }
  return `${d}Z`;
}

/** What each stamp is drawn as. `outline`: the silhouette that stays when it is locked. */
export type Design = { outline: { kind: 'circle'; r: number } | { kind: 'path'; d: string } };

export const DESIGNS = {
  'first-dinner': { outline: { kind: 'circle', r: 46 } },
  'dinners-5': { outline: { kind: 'path', d: scallop(14, 38, 3.5) } },
  'dinners-10': { outline: { kind: 'path', d: polygon(8, 46, 22.5) } },
  'dinners-25': { outline: { kind: 'path', d: star(12, 48, 39) } },
  'dinners-50': { outline: { kind: 'circle', r: 46 } },
  'first-rescue': { outline: { kind: 'path', d: polygon(6, 46, 0) } },
  'rescues-5': { outline: { kind: 'path', d: scallop(10, 36, 5) } },
  'full-week': { outline: { kind: 'circle', r: 46 } },
} as const satisfies Record<string, Design>;
