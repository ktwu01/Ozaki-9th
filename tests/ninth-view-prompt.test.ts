import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ViewPrompt } from '../src/ninth/view-prompt';

test('view prompt lasts three active seconds and resets for replay', () => {
  const prompt = new ViewPrompt();
  assert.equal(prompt.update(false, 1, 1, false), false);
  assert.equal(prompt.update(true, 2, 1, false), true);
  assert.equal(prompt.update(true, 3, 1, false), true);
  assert.equal(prompt.update(true, 3, 60, true), false);
  assert.equal(prompt.update(true, 4, 1, false), true);
  assert.equal(prompt.update(true, 5, 1, false), false);
  assert.equal(prompt.update(true, 6, 1, false), false);
  assert.equal(prompt.update(false, 0, 0, false), false);
  assert.equal(prompt.update(true, 1, 1, false), true);
});
