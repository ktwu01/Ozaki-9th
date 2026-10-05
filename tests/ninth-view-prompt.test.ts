import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ViewPrompt } from '../src/ninth/view-prompt';

test('each flight scene gets an eight-second view hint, including reentry', () => {
  const prompt = new ViewPrompt();
  assert.equal(prompt.update(null, 0, 0, false), false);
  let elapsed = 0;
  for (const stage of ['airlock', 'tumble', 'reentry', 'skip', 'cloud', 'wingsuit', 'ski']) {
    assert.equal(prompt.update(stage, elapsed, 0.1, false), true);
    assert.equal(prompt.fading, false);
    elapsed += 7;
    assert.equal(prompt.update(stage, elapsed, 7, false), true);
    assert.equal(prompt.fading, true);
    elapsed += 1;
    assert.equal(prompt.update(stage, elapsed, 1, false), false);
    elapsed += 10;
    assert.equal(prompt.update(stage, elapsed, 10, false), false);
  }
  assert.equal(prompt.update(null, elapsed, 0, false), false);
});

test('pause preserves hint duration and replay or returning to a scene resets it', () => {
  const prompt = new ViewPrompt();
  prompt.update('reentry', 30, 0, false);
  assert.equal(prompt.update('reentry', 34, 4, false), true);
  assert.equal(prompt.update('reentry', 34, 60, true), false);
  assert.equal(prompt.update('reentry', 37, 3, false), true);
  assert.equal(prompt.update('reentry', 38, 1, false), false);
  assert.equal(prompt.update('skip', 39, 1, false), true);
  assert.equal(prompt.update('reentry', 40, 1, false), true);
  assert.equal(prompt.fading, false);
  prompt.update('reentry', 48, 8, false);
  assert.equal(prompt.update('reentry', 1, 0.1, false), true);
  assert.equal(prompt.fading, false);
});
