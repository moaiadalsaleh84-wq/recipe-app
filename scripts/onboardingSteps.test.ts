import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resumeAt, stepAfter, stepsFor } from '../src/lib/onboardingSteps.ts';

test("Here's tonight comes after Your first week and before the paywall", () => {
  const order = stepsFor({ share: false, tonight: true });
  assert.equal(stepAfter(order, 'week'), 'tonight');
  assert.equal(stepAfter(order, 'tonight'), 'paywall');
  assert.equal(stepAfter(order, 'deal'), 'week');
});

test("with no real pick for tonight the step is skipped, nothing is made up", () => {
  const order = stepsFor({ share: false, tonight: false });
  assert.ok(!order.includes('tonight'));
  assert.equal(stepAfter(order, 'week'), 'paywall');
});

test('a Pro member sees tonight, then the quiz ends: no paywall', () => {
  const order = stepsFor({ share: false, tonight: true, pro: true });
  assert.equal(stepAfter(order, 'week'), 'tonight');
  assert.equal(stepAfter(order, 'tonight'), null);
  assert.equal(stepAfter(stepsFor({ share: false, tonight: false, pro: true }), 'week'), null);
});

test('the share practice stays off unless switched on', () => {
  assert.ok(!stepsFor({ share: false, tonight: true }).includes('share'));
  assert.equal(stepAfter(stepsFor({ share: true, tonight: true }), 'name'), 'share');
});

test('closing the app mid-way resumes in the right place', () => {
  const order = stepsFor({ share: false, tonight: true });
  assert.equal(resumeAt('diet', order), 'diet');
  assert.equal(resumeAt('tonight', order), 'week');
  assert.equal(resumeAt('share', order), 'deal');
  assert.equal(resumeAt('paywall', order), 'paywall');
  assert.equal(resumeAt(null, order), 'hello');
  assert.equal(resumeAt('nonsense', order), 'hello');
});
