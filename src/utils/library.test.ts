import test from 'node:test';
import assert from 'node:assert/strict';
import { orderLibrary } from '../components/Library';

const nb = (id: string, pin?: number) => ({ id, name: id, pages: [], activePage: 0, ...(pin ? { pin } : {}) }) as never;

test('pinned notebooks come first, newest pin on top, the rest keep their order', () => {
  const out = orderLibrary([nb('a'), nb('b', 100), nb('c'), nb('d', 200)]);
  assert.deepEqual(out.map((b: { id: string }) => b.id), ['d', 'b', 'a', 'c']);
});
