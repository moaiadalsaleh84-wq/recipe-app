import assert from 'node:assert/strict';
import { test } from 'node:test';
import { upkeepDue } from '../src/lib/upkeep.ts';

test('a failed fix waits for the next day', () => {
  assert.equal(upkeepDue(undefined, 'n', '2026-12-20'), true);
  assert.equal(upkeepDue({ n: '2026-12-20' }, 'n', '2026-12-20'), false);
  assert.equal(upkeepDue({ n: '2026-12-20' }, 'n', '2026-12-21'), true);
});
