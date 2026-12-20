import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsInQr, qrMatrix, qrSvg } from './qr';

test('QR matrix is square with finder patterns, and long text is refused', async () => {
  const m = await qrMatrix('https://solarscribe.vercel.app/#data=abc');
  assert.equal(m.length, m[0].length);
  assert.ok(m[0][0] && m[0][6] && m[6][0]); // top-left finder corners are dark
  assert.match(qrSvg(m), /^<svg[^>]+viewBox/);
  assert.equal(fitsInQr('x'.repeat(2953)), true);
  assert.equal(fitsInQr('x'.repeat(2954)), false);
  await assert.rejects(qrMatrix('x'.repeat(3000)));
});
