import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetHeightFor } from './canvasRenderer';

test('Letter, A4 and landscape pages keep their shape', () => {
  assert.equal(Math.round(sheetHeightFor(612, 792)), 1056); // US Letter
  assert.equal(Math.round(sheetHeightFor(595, 842)), 1155); // A4 is taller than Letter
  assert.equal(Math.round(sheetHeightFor(792, 612)), 631); // landscape
});

test('bad sizes fall back to Letter and extremes are clamped', () => {
  assert.equal(sheetHeightFor(0, 0), 1056);
  assert.equal(sheetHeightFor(NaN, 100), 1056);
  assert.ok(sheetHeightFor(10, 1_000_000) <= 816 * 6);
  assert.ok(sheetHeightFor(1_000_000, 10) >= 120);
});

import { buildPdfBlob } from './canvasRenderer';

// A valid 1x1 JPEG, so the PDF contains a real image stream.
const JPEG =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

test('PDF pages are sized in points: an 816x1056 sheet is exactly US Letter', async () => {
  const fake = (w: number, h: number) => ({ width: w, height: h, toDataURL: () => 'data:image/jpeg;base64,' + JPEG });
  const blob = buildPdfBlob([fake(816, 1056), fake(1056, 816)] as never);
  const text = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert.match(text, /MediaBox\[0 0 612 792\]/);
  assert.match(text, /MediaBox\[0 0 792 612\]/);
  // every xref entry must point at its "N 0 obj"
  const xref = text.slice(text.lastIndexOf('xref\n0 '));
  const offs = [...xref.matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offs.forEach((o, i) => assert.equal(text.slice(o, o + 8).startsWith(`${i + 1} 0 obj`), true, `object ${i + 1}`));
  assert.equal(Number(text.slice(text.lastIndexOf('startxref') + 10).split('\n')[0]), text.lastIndexOf('xref\n0 '));
});
