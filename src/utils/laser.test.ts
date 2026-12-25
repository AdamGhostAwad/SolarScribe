import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LASER_LIFE, LaserStroke, laserAlpha, laserLife, pruneLasers, setLaserLife } from './laser';

test('laser line fades from fully visible to gone after its lifetime', () => {
  setLaserLife(DEFAULT_LASER_LIFE);
  assert.equal(laserAlpha(0), 1);
  assert.ok(laserAlpha(DEFAULT_LASER_LIFE / 2) > 0.45 && laserAlpha(DEFAULT_LASER_LIFE / 2) < 0.55);
  assert.equal(laserAlpha(DEFAULT_LASER_LIFE), 0);
  assert.equal(laserAlpha(DEFAULT_LASER_LIFE * 5), 0);
});

test('the lifetime is longer than before and stays within 1.5 to 8 seconds', () => {
  assert.ok(DEFAULT_LASER_LIFE >= 3500);
  setLaserLife(100);
  assert.equal(laserLife(), 1500);
  setLaserLife(60000);
  assert.equal(laserLife(), 8000);
  setLaserLife(DEFAULT_LASER_LIFE);
});

test('pruneLasers drops old points, removes empty strokes and reports what is left', () => {
  setLaserLife(DEFAULT_LASER_LIFE);
  const l: LaserStroke[] = [
    { c: '#f00', pts: [[0, 0, 0], [1, 1, 2500], [2, 2, 4000]] },
    { c: '#0f0', pts: [[0, 0, 100]] },
  ];
  assert.equal(pruneLasers(l, 4100), true); // the t=0 point and the whole second stroke are older than 4 s
  assert.equal(l.length, 1);
  assert.deepEqual(l[0].pts, [[1, 1, 2500], [2, 2, 4000]]);
  assert.equal(pruneLasers(l, 4000 + DEFAULT_LASER_LIFE), false);
  assert.equal(l.length, 0);
});
