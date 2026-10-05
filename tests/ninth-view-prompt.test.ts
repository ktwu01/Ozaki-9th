import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ViewPrompt } from '../src/ninth/view-prompt';

test('view hint stays prominent for eight active seconds, then remains until used', () => {
  const prompt = new ViewPrompt();
  assert.equal(prompt.update(false, 1, 1, false), false);
  assert.equal(prompt.update(true, 2, 1, false), true);
  assert.equal(prompt.prominent, true);
  assert.equal(prompt.update(true, 2, 60, true), false);
  assert.equal(prompt.prominent, true);
  assert.equal(prompt.update(true, 9, 7, false), true);
  assert.equal(prompt.prominent, false);
  assert.equal(prompt.update(true, 69, 60, false), true);
  prompt.acknowledge();
  assert.equal(prompt.fading, true);
  assert.equal(prompt.update(true, 69.5, 0.5, false), true);
  assert.equal(prompt.update(true, 69.5, 60, true), false);
  assert.equal(prompt.update(true, 70, 0.5, false), false);
  assert.equal(prompt.update(false, 0, 0, false), false);
  assert.equal(prompt.fading, false);
  assert.equal(prompt.update(true, 1, 1, false), true);
  assert.equal(prompt.prominent, true);
});

test('using V before the hint appears prevents a later reminder', () => {
  const prompt = new ViewPrompt();
  prompt.update(false, 1, 1, false);
  prompt.acknowledge();
  assert.equal(prompt.update(true, 2, 1, false), false);
});
