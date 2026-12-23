import test from 'node:test';
import assert from 'node:assert/strict';
import { LASER_LIFE, LaserStroke, laserAlpha, pruneLasers } from './laser';

test('laser line fades from fully visible to gone after its lifetime', () => {
  assert.equal(laserAlpha(0), 1);
  assert.ok(laserAlpha(LASER_LIFE / 2) > 0.45 && laserAlpha(LASER_LIFE / 2) < 0.55);
  assert.equal(laserAlpha(LASER_LIFE), 0);
  assert.equal(laserAlpha(LASER_LIFE * 5), 0);
});

test('pruneLasers drops old points, removes empty strokes and reports what is left', () => {
  const l: LaserStroke[] = [
    { c: '#f00', pts: [[0, 0, 0], [1, 1, 500], [2, 2, 2000]] },
    { c: '#0f0', pts: [[0, 0, 100]] },
  ];
  assert.equal(pruneLasers(l, 2000), true); // the point from t=0 and the whole second stroke are older than 1.8 s
  assert.equal(l.length, 1);
  assert.deepEqual(l[0].pts, [[1, 1, 500], [2, 2, 2000]]);
  assert.equal(pruneLasers(l, 2000 + LASER_LIFE), false);
  assert.equal(l.length, 0);
});
