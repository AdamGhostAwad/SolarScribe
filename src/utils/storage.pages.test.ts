import test from 'node:test';
import assert from 'node:assert/strict';
import { initPages, mkNotebook } from './storage';

test('the active page is saved once, not twice', () => {
  const b = mkNotebook('x');
  initPages(b);
  b.items.push({ t: 't', x: 0, y: 0, s: 'PAYLOAD', c: 'ink', z: 20 } as never);
  const json = JSON.stringify({ books: [b], cur: b.id });
  assert.equal(json.split('PAYLOAD').length - 1, 1);
  assert.ok(!('items' in JSON.parse(json).books[0]));
});

test('the notebook still reads and writes through to the active page', () => {
  const b = mkNotebook('x');
  initPages(b);
  b.items = [];
  assert.equal(b.items, b.pages[0].items);
  const back = JSON.parse(JSON.stringify(b));
  initPages(back);
  assert.equal(back.pages.length, 1);
  assert.equal(back.items, back.pages[0].items);
});
