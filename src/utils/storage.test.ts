/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBook, mkNotebook, uid } from './storage';

test('uid gives distinct ids', () => {
  const ids = new Set(Array.from({ length: 5000 }, () => uid()));
  assert.equal(ids.size, 5000);
});

test('cleanBook rejects non-objects and keeps a usable page list', () => {
  assert.equal(cleanBook(null), null);
  assert.equal(cleanBook([]), null);
  const b = cleanBook({ name: 'x' });
  assert.ok(b);
  assert.equal(b.pages.length, 1);
  assert.deepEqual(b.pages[0].view, { x: 0, y: 0, z: 1 });
});

test('cleanBook drops malformed items and keeps good ones', () => {
  const good = { t: 's', c: '#000', w: 3, p: [[0, 0, 0.5], [10, 10, 0.5]] };
  const b = cleanBook({
    name: 'n',
    items: [
      good,
      { t: 's', p: 'nope', w: 3 },
      { t: 's', p: [[NaN, 0, 0]], w: 3 },
      { t: 'h', k: 'line', x: 0, y: 0, x2: 5, y2: 5, c: '#000', w: 2 },
      { t: 'h', k: 'line', x: 0 },
      { t: 't', x: 1, y: 2, s: 'hi', c: 'ink', z: 20 },
      { t: 'img', src: 'data:image/png;base64,AA', x: 0, y: 0, w: 10, h: 10 },
      { t: 'mystery' },
      42,
      null,
    ],
  });
  assert.ok(b);
  assert.equal(b.pages[0].items.length, 4);
});

test('cleanBook repairs bad view and active page', () => {
  const b = cleanBook({ name: 'n', pages: [{ name: 'p', items: [], view: { x: 1, y: 2, z: 0 } }], activePage: 9 });
  assert.ok(b);
  assert.deepEqual(b.pages[0].view, { x: 0, y: 0, z: 1 });
  assert.equal(b.activePage, 0);
});

test('mkNotebook exposes the active page through items/view/bg', () => {
  const b = mkNotebook('t');
  b.items = [{ t: 't', x: 0, y: 0, s: 'a', c: 'ink', z: 10 }];
  assert.equal(b.pages[0].items.length, 1);
});
