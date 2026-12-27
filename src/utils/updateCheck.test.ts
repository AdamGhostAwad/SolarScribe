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

import { LARGE_INK_AREA, inkLowLatency } from './safeMode';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36';
const AND = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';
test('ink speed: Windows uses the compatible canvas in big windows only, other systems keep low latency', () => {
  assert.equal(inkLowLatency('auto', 1920, 1000, null, WIN, false), false); // large Windows window
  assert.equal(inkLowLatency('auto', 1000, 700, null, WIN, false), true); // smaller Windows window
  assert.equal(inkLowLatency('auto', 3000, 2000, null, AND, false), true); // not Windows
  const edge = Math.sqrt(LARGE_INK_AREA * 0.95); // near the limit keeps whatever it was (no flip-flopping)
  assert.equal(inkLowLatency('auto', edge, edge, true, WIN, false), true);
  assert.equal(inkLowLatency('auto', edge, edge, false, WIN, false), false);
  assert.equal(inkLowLatency('on', 3000, 2000, null, WIN, false), true);
  assert.equal(inkLowLatency('off', 500, 500, null, AND, false), false);
  assert.equal(inkLowLatency('auto', 500, 500, null, AND, true), false); // safe graphics mode
});
