import test from 'node:test';
import assert from 'node:assert/strict';
import { shortcutKey } from './keys';

test('Latin keys and named keys are unchanged', () => {
  assert.equal(shortcutKey({ key: 'P', code: 'KeyP' }), 'p');
  assert.equal(shortcutKey({ key: 'ArrowLeft', code: 'ArrowLeft' }), 'arrowleft');
  assert.equal(shortcutKey({ key: ' ', code: 'Space' }), ' ');
  assert.equal(shortcutKey({ key: '?', code: 'Slash' }), '?');
});

test('non-Latin layouts fall back to the physical key', () => {
  assert.equal(shortcutKey({ key: 'ح', code: 'KeyP' }), 'p'); // Arabic layout
  assert.equal(shortcutKey({ key: 'з', code: 'KeyP' }), 'p'); // Russian layout
  assert.equal(shortcutKey({ key: '١', code: 'Digit1' }), '1');
});

test('unknown non-ASCII key without a code is lower-cased as is', () => {
  assert.equal(shortcutKey({ key: 'Ж' }), 'ж');
});
