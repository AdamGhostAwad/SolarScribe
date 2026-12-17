/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bb,
  classifyStrokeToShape,
  eraseStroke,
  findScribbledItems,
  hit,
  shiftItem,
  toWorld,
  zoomViewAt,
} from './geometry';
import { ShapeItem, StrokeItem, StrokePoint } from '../types/solarscribe';

test('bounding box and hit testing on stroke and shape', () => {
  const stroke: StrokeItem = {
    t: 's',
    c: 'ink',
    w: 4,
    p: [
      [10, 20, 0.5],
      [110, 20, 0.5],
    ],
  };
  const box = bb(stroke);
  assert.deepEqual(box, [6, 16, 114, 24]);
  assert.equal(hit(stroke, 60, 21, 6), true);
  assert.equal(hit(stroke, 60, 80, 6), false);

  const rect: ShapeItem = { t: 'h', k: 'rect', x: 0, y: 0, x2: 100, y2: 50, c: '#0a84ff', w: 3 };
  assert.deepEqual(bb(rect), [0, 0, 100, 50]);
  assert.equal(hit(rect, 50, 25, 4), true);
});

test('geometric stroke eraser splits a stroke into two segments', () => {
  const stroke: StrokeItem = {
    t: 's',
    c: 'ink',
    w: 2,
    p: [
      [0, 0, 0.5],
      [50, 0, 0.5],
      [100, 0, 0.5],
    ],
  };
  const pieces = eraseStroke(stroke, [50, -5], [50, 5], 10);
  assert.ok(pieces && pieces.length === 2);
  assert.ok(pieces[0].p[pieces[0].p.length - 1][0] < 42);
  assert.ok(pieces[1].p[0][0] > 58);
});

test('shape recognition classifies straight lines and ellipses', () => {
  const linePts: StrokePoint[] = Array.from({ length: 12 }, (_, i) => [i * 20, i * 10, 0.5]);
  const lineStroke: StrokeItem = { t: 's', c: 'ink', w: 4, p: linePts };
  const lineShape = classifyStrokeToShape(lineStroke, 1, false);
  assert.ok(lineShape && lineShape.k === 'line');

  const circlePts: StrokePoint[] = Array.from({ length: 40 }, (_, i) => {
    const a = (i / 39) * Math.PI * 2;
    return [100 + Math.cos(a) * 60, 100 + Math.sin(a) * 60, 0.5];
  });
  const circleStroke: StrokeItem = { t: 's', c: '#0a84ff', w: 4, p: circlePts };
  const circleShape = classifyStrokeToShape(circleStroke, 1, false);
  assert.ok(circleShape && circleShape.k === 'ellipse');
});

test('scribble-to-erase detects dense zig-zag over target item', () => {
  const target: ShapeItem = { t: 'h', k: 'rect', x: 40, y: 40, x2: 120, y2: 100, c: 'ink', w: 4 };
  const scribblePts: StrokePoint[] = [];
  for (let i = 0; i < 18; i++) {
    scribblePts.push([45 + (i % 2) * 70, 45 + i * 3, 0.5]);
  }
  const scribble: StrokeItem = { t: 's', c: 'ink', w: 4, p: scribblePts };
  const matched = findScribbledItems(scribble, [target, scribble], 1);
  assert.equal(matched.length, 1);
  assert.equal(matched[0], target);
});

test('shiftItem and zoomViewAt preserve world anchor point', () => {
  const rect: ShapeItem = { t: 'h', k: 'rect', x: 10, y: 20, x2: 30, y2: 40, c: 'ink', w: 2 };
  shiftItem(rect, 5, -10);
  assert.deepEqual([rect.x, rect.y, rect.x2, rect.y2], [15, 10, 35, 30]);

  const view = { x: 100, y: 50, z: 1 };
  const before = toWorld(300, 250, 0, 0, view);
  const zoomed = zoomViewAt(view, 300, 250, 0, 0, 2);
  const after = toWorld(300, 250, 0, 0, zoomed);
  assert.ok(Math.abs(before[0] - after[0]) < 1e-6);
  assert.ok(Math.abs(before[1] - after[1]) < 1e-6);
});
