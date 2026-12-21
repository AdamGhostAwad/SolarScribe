import test from 'node:test';
import assert from 'node:assert/strict';
import { newerVersion } from './updateCheck';

test('newerVersion compares x.y.z numerically', () => {
  assert.equal(newerVersion('2.1.1', 'v2.2.0'), true);
  assert.equal(newerVersion('2.1.1', 'v2.1.1'), false);
  assert.equal(newerVersion('2.10.0', 'v2.9.9'), false);
  assert.equal(newerVersion('2.1.1', 'v10.0.0'), true);
  assert.equal(newerVersion('', 'v2.2.0'), false);
  assert.equal(newerVersion('2.1.1', 'nightly'), false);
});

import { appLinkFromShareLink } from './shareLink';
test('desktop app link keeps the notebook data', () => {
  assert.equal(appLinkFromShareLink('https://solarscribe.vercel.app/#data=AbC_-1'), 'solarscribe://open#data=AbC_-1');
  assert.equal(appLinkFromShareLink('https://solarscribe.vercel.app#data=x'), 'solarscribe://open#data=x');
});
