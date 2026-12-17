import test from 'node:test';
import assert from 'node:assert/strict';
import { SnapshotPool } from './snapshots';

const img = (src: string) => ({ t: 'img', x: 1, y: 2, w: 3, h: 4, src }) as never;
const big = 'data:image/webp;base64,' + 'A'.repeat(5000);

test('snapshots round-trip and keep pictures out of the string', () => {
  const p = new SnapshotPool();
  const items = [img(big), { t: 't', x: 0, y: 0, s: 'hello', c: 'ink', z: 20 }] as never[];
  const s = p.snap(items);
  assert.ok(s.length < 400);
  assert.deepEqual(p.restore(s), items);
});

test('the same picture is stored once, short strings are untouched', () => {
  const p = new SnapshotPool();
  p.snap([img(big)]);
  p.snap([img(big)]);
  assert.equal(p.size, 1);
  assert.match(p.snap([img('data:small')]), /data:small/);
  assert.equal(p.size, 1);
});

test('prune keeps pictures that live snapshots use and drops the rest', () => {
  const p = new SnapshotPool();
  const a = p.snap([img(big)]);
  p.snap([img(big + 'B')]);
  assert.equal(p.size, 2);
  p.prune([a]);
  assert.equal(p.size, 1);
  assert.deepEqual(p.restore(a), [img(big)]);
});
