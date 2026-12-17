import assert from 'node:assert/strict';
import test from 'node:test';
import { newVisitTime, rollVisit } from './visitTime';

test('a new visit moves this visit into "last" and restarts at 0', () => {
  const b = { time: { total: 600000, cur: 240000, prev: 100000, visits: 3, v: 2 } };
  rollVisit(b);
  assert.deepEqual(b.time, { total: 600000, cur: 0, prev: 240000, visits: 4, v: 2 });
});

test('a notebook not opened this visit keeps its earlier "last"', () => {
  const b = { time: { total: 600000, cur: 0, prev: 240000, visits: 4, v: 2 } };
  rollVisit(b);
  assert.deepEqual(b.time, { total: 600000, cur: 0, prev: 240000, visits: 4, v: 2 });
});

test('old data where cur just repeated total is not shown as a visit', () => {
  const b = { time: { total: 900000, cur: 900000, prev: 0, visits: 1 } };
  rollVisit(b);
  assert.deepEqual(b.time, { total: 900000, cur: 0, prev: 0, visits: 1, v: 2 });
});

test('first visit of a new notebook becomes "last" next time; total never shrinks', () => {
  const b = { time: newVisitTime() };
  b.time.total += 120000;
  b.time.cur += 120000;
  rollVisit(b);
  assert.equal(b.time.prev, 120000);
  assert.equal(b.time.cur, 0);
  assert.equal(b.time.total, 120000);
  b.time.total += 30000;
  b.time.cur += 30000;
  assert.ok(b.time.cur < b.time.total, 'this visit < total after a second visit');
});

test('bad or missing values do not break it', () => {
  const b = { time: { total: NaN, cur: -5, prev: 'x', visits: undefined, v: 2 } as never };
  rollVisit(b);
  assert.deepEqual(b.time, { total: 0, cur: 0, prev: 0, visits: 1, v: 2 });
  const none: { time?: never } = {};
  rollVisit(none);
  assert.equal(none.time, undefined);
});
