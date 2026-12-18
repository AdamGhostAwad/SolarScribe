import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { mkNotebook } from './storage';
import { packSolarscribe, unpackSolarscribe, SolarscribeFileError } from './solarscribeFile';
import { hasEmbeddedPictures, linkToNotebook, notebookToLink, sharedDataFromHash } from './shareLink';

const PNG = 'data:image/png;base64,' + Buffer.from(Array.from({ length: 3000 }, (_, i) => i % 251)).toString('base64');
const withPictures = () => {
  const b = mkNotebook('Pics');
  b.pages[0].items.push({ t: 'img', src: PNG, x: 1, y: 2, w: 30, h: 40 } as never, { t: 't', x: 0, y: 0, s: 'hi', c: 'ink', z: 20 } as never);
  b.pages[0].pdfImage = PNG;
  return b;
};

test('a notebook round-trips through .solarscribe and pictures live in assets/', () => {
  const bytes = packSolarscribe([withPictures()]);
  
  const names = Object.keys(unzipSync(bytes));
  assert.ok(names.includes('manifest.json') && names.includes('notebook.json') && names.some((n) => n.startsWith('assets/')));
  assert.equal(names.filter((n) => n.startsWith('assets/')).length, 1); // the same picture is stored once
  const out = unpackSolarscribe(bytes);
  assert.equal(out.manifest?.format, 'solarscribe-notebook');
  assert.equal(out.manifest?.schemaVersion, 1);
  assert.equal(out.books[0].name, 'Pics');
  const items = out.books[0].pages[0].items;
  assert.equal((items.find((i) => i.t === 'img') as { src: string }).src, PNG);
  assert.equal(out.books[0].pages[0].pdfImage, PNG);
});

test('a library file keeps several notebooks and the current one', () => {
  const a = mkNotebook('A');
  const b = mkNotebook('B');
  const out = unpackSolarscribe(packSolarscribe([a, b], { library: true, cur: b.id }));
  assert.deepEqual(out.books.map((x) => x.name), ['A', 'B']);
  assert.equal(out.cur, b.id);
  assert.equal(out.manifest?.format, 'solarscribe-library');
});

test('older .json backups still open', () => {
  const a = mkNotebook('Old');
  const json = JSON.stringify({ app: 'solarscribe', v: 1, data: { books: [a], cur: a.id } });
  assert.equal(unpackSolarscribe(new TextEncoder().encode(json)).books[0].name, 'Old');
});

test('damaged, foreign and newer files give clear errors', () => {
  assert.throws(() => unpackSolarscribe(new Uint8Array([0x50, 0x4b, 1, 2, 3, 4, 5])), SolarscribeFileError);
  assert.throws(() => unpackSolarscribe(zipSync({ 'readme.txt': strToU8('hi') })), /no manifest/);
  assert.throws(() => unpackSolarscribe(strToU8('hello')), /not a Solarscribe/);
  const mf = (v: number) => zipSync({ 'manifest.json': strToU8(JSON.stringify({ format: 'solarscribe-notebook', schemaVersion: v })), 'notebook.json': strToU8('{}') });
  assert.throws(() => unpackSolarscribe(mf(2)), /newer version/);
});

test('share links: small notebooks fit in a link and come back; pictures fall back to a file', async () => {
  const b = mkNotebook('Shared');
  b.pages[0].items.push({ t: 's', c: 'ink', w: 3, p: [[1.23456, 2.34567, 0.5123], [5.6789, 6.789, 0.6]] } as never);
  const link = await notebookToLink(b);
  assert.ok(link && link.length < 30000 && link.startsWith('https://solarscribe.vercel.app/#data='));
  const data = sharedDataFromHash(link!.slice(link!.indexOf('#')));
  const back = await linkToNotebook(data!);
  assert.equal(back.name, 'Shared');
  const stroke = back.pages[0].items.find((i) => i.t === 's') as { p: number[][] };
  assert.deepEqual(stroke.p[0], [1.23, 2.35, 0.51]);
  assert.equal(hasEmbeddedPictures(withPictures()), true);
  assert.equal(await notebookToLink(withPictures()), null);
});

test('share links: huge notebooks are refused, bad data is rejected', async () => {
  const big = mkNotebook('Big');
  const pts = Array.from({ length: 40000 }, () => [Math.random() * 900, Math.random() * 900, Math.random()]);
  big.pages[0].items.push({ t: 's', c: 'ink', w: 3, p: pts } as never);
  assert.equal(await notebookToLink(big), null);
  assert.equal(sharedDataFromHash('#data=abc$%'), null);
  await assert.rejects(() => linkToNotebook('AAAA'));
});
