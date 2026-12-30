import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOODLES, DOODLE_NAMES } from '../src/components/brio/doodles.ts';
import { CELL, items } from '../src/components/brio/patternCells.ts';

test('every food shape is there, and each has a drawing', () => {
  for (const name of ['whisk', 'egg', 'chili', 'fork', 'spoon', 'pan', 'leaf', 'tomato', 'garlic', 'knife', 'chopsticks', 'noodles', 'pot']) {
    assert.ok(DOODLE_NAMES.includes(name), name);
    assert.ok(/^M[\d. ]/.test(DOODLES[name].d), `${name} starts with a move`);
    assert.ok(!/NaN|undefined/.test(DOODLES[name].d), `${name} is clean`);
  }
});

test('the same cell always holds the same drawing, on any width', () => {
  const narrow = items(320, 400);
  const wide = items(390, 400);
  const at = (list: ReturnType<typeof items>, key: string) => list.find((i) => i.key === key);
  for (const key of ['0-0', '2-3', '4-5']) assert.deepEqual(at(narrow, key), at(wide, key), key);
});

test('the same density at every width: one cell is a fixed size', () => {
  const per = (w: number) => items(w, 620).length / (Math.ceil(w / CELL) + 1);
  assert.equal(per(320), per(390));
  assert.ok(items(390, 620).length > items(320, 620).length - 1, 'a wider phone shows more, not bigger');
});

test('no drawing sits next to the same drawing', () => {
  const list = items(390, 844);
  const name = new Map(list.map((i) => [i.key, i.name]));
  for (const i of list) {
    const [c, r] = i.key.split('-').map(Number);
    assert.notEqual(i.name, name.get(`${c - 1}-${r}`), `left of ${i.key}`);
    assert.notEqual(i.name, name.get(`${c}-${r - 1}`), `above ${i.key}`);
  }
});

test('hand-drawn: sizes and turns vary a little, always inside the same range', () => {
  const list = items(390, 844);
  const sizes = list.map((i) => i.size);
  assert.ok(Math.min(...sizes) >= 26 && Math.max(...sizes) <= 34);
  assert.ok(new Set(list.map((i) => Math.round(i.turn))).size > 20, 'many different turns');
  assert.ok(list.every((i) => Math.abs(i.turn) <= 28 + 25));
});
