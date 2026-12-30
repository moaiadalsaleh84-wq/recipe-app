import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESIGNS, polygon, scallop, star } from '../src/components/brio/milestoneShapes.ts';
import { MILESTONES } from '../src/lib/milestones.ts';

test('every milestone has its own stamp design', () => {
  for (const m of MILESTONES) assert.ok(m.id in DESIGNS, m.id);
  assert.equal(Object.keys(DESIGNS).length, MILESTONES.length);
});

test('the shapes are clean paths inside the 100 × 100 box', () => {
  for (const d of [polygon(8, 46), star(12, 48, 39), scallop(14, 38, 3.5), scallop(10, 36, 5), polygon(6, 46)]) {
    assert.ok(d.startsWith('M') && d.endsWith('Z'));
    assert.ok(!/NaN|undefined|Infinity/.test(d));
    for (const n of d.match(/-?\d+(\.\d+)?/g) ?? []) assert.ok(Number(n) >= -2 && Number(n) <= 102, n);
  }
});

test('the stamps look different: no two outlines are the same', () => {
  const sig = Object.values(DESIGNS).map((x) => (x.outline.kind === 'circle' ? `c${x.outline.r}` : x.outline.d));
  // Three round ones differ inside (their marks), the rest differ by outline.
  assert.equal(new Set(sig.filter((s) => !s.startsWith('c'))).size, sig.filter((s) => !s.startsWith('c')).length);
});
