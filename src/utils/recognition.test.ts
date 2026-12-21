import test from 'node:test';
import assert from 'node:assert/strict';
import { joinHamzaAlef, recognizeHandwriting, resolveRecogLang, scoreCandidates, splitWords } from './recognition';
import { groupLines } from './geometry';
import type { StrokeItem } from '../types/solarscribe';

const stroke = (): StrokeItem =>
  ({ t: 's', c: '#000', w: 3, p: [[0, 0, 0.5], [10, 5, 0.5], [20, 0, 0.5], [30, 6, 0.5]] }) as unknown as StrokeItem;

function setup(lang: string, onLine: boolean) {
  const calls: { url: string; body: string }[] = [];
  Object.defineProperty(globalThis, 'navigator', { value: { language: lang, onLine }, configurable: true });
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: String(init?.body ?? '') });
    return { ok: true, json: async () => ['SUCCESS', [['id', ['نص']]]] };
  };
  return calls;
}

test('resolveRecogLang: explicit single language, anything else reads both', () => {
  assert.equal(resolveRecogLang('ar'), 'ar');
  assert.equal(resolveRecogLang('en'), 'en');
  assert.equal(resolveRecogLang('mix'), 'mix');
  assert.equal(resolveRecogLang('auto'), 'mix');
  assert.equal(resolveRecogLang(undefined), 'mix');
});

const mk = (pts: number[][]): StrokeItem => ({ t: 's', c: '#000', w: 3, p: pts.map((q) => [q[0], q[1], 0.5]) }) as unknown as StrokeItem;
const body = (x: number) => mk([[x, 100], [x + 20, 112], [x + 40, 100], [x + 60, 118]]); // letter-sized, y 100-118
const dot = (x: number, y: number) => mk([[x, y], [x + 1, y]]);

test('groupLines keeps Arabic dots above and below with their letters (one line)', () => {
  const letters = [body(0), body(70), body(140)];
  const dots = [dot(20, 80), dot(30, 80), dot(90, 140), dot(160, 82)]; // above and below the letters
  const all = [...letters, ...dots];
  const lines = groupLines(all, all);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].length, 7);
});

test('groupLines still separates real lines of text', () => {
  const l2 = [body(0), body(70)].map((s) => mk(s.p.map((q) => [q[0], q[1] + 120])));
  const all = [body(0), body(70), ...l2, dot(10, 90), dot(10, 215)];
  const lines = groupLines(all, all);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].length, 3);
  assert.equal(lines[1].length, 3);
});

test('scoreCandidates prefers agreeing, single-script candidates over scattered noise', () => {
  const good = scoreCandidates(['مرحبا', 'مرحبا.', 'مرحبًا', 'مرجبا']);
  const noise = scoreCandidates(['l_o~', 'xQ|', 'ï)', 'w3']);
  assert.ok(good > 0.6, String(good));
  assert.ok(noise < 0.4, String(noise));
  assert.equal(scoreCandidates([]), 0);
});

test('splitWords orders words by writing order, not by position', () => {
  const w1 = mk([[300, 100], [320, 118], [340, 100]]); // written first, at the right (Arabic)
  const w2 = mk([[0, 100], [20, 118], [40, 100]]); // written second, to its left
  const ws = splitWords([w2, w1], [w1, w2]);
  assert.equal(ws.length, 2);
  assert.equal(ws[0][0], w1);
});

test('mix mode asks both languages and keeps the better reading', async () => {
  const seen: string[] = [];
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US', onLine: true }, configurable: true });
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
    const lg = /itc=(\w+)-/.exec(url)![1];
    seen.push(lg);
    return { ok: true, json: async () => ['SUCCESS', [['id', lg === 'ar' ? ['مرحبا', 'مرحبا.', 'مرحبًا', 'مرجبا'] : ['l_o~', 'xQ|', 'ï)', 'w3']]]] };
  };
  const st = [body(0), body(70)];
  const txt = await recognizeHandwriting(st, st, { online: true, lang: 'mix' });
  assert.equal(txt, 'مرحبا');
  assert.deepEqual(seen.sort(), ['ar', 'en']);
});

test('dots are sent as real strokes of at least 3 points', async () => {
  const calls = setup('en-US', true);
  const st = [body(0), body(70), dot(20, 85)];
  await recognizeHandwriting(st, st, { online: true, lang: 'ar' });
  const ink = JSON.parse(calls[0].body).requests[0].ink as number[][][];
  assert.equal(ink.length, 3);
  assert.ok(ink[2][0].length >= 3);
});

test('online mode requests Google with the chosen language id', async () => {
  const calls = setup('en-US', true);
  const txt = await recognizeHandwriting([stroke()], [stroke()], { online: true, lang: 'ar' });
  assert.equal(txt, 'نص');
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /itc=ar-t-i0-handwrit/);
  assert.equal(JSON.parse(calls[0].body).requests[0].language, 'ar');
});

test('on-device only never contacts Google, even when online', async () => {
  const calls = setup('en-US', true);
  await assert.rejects(recognizeHandwriting([stroke()], [stroke()], { online: false, lang: 'en' }));
  assert.equal(calls.length, 0);
});

test('mix mode: a lone ء is not read as an English S', async () => {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US', onLine: true }, configurable: true });
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
    const ar = /itc=ar-/.test(url);
    return { ok: true, json: async () => ['SUCCESS', [['id', ar ? ['ع', 'ء', 'و'] : ['S', 's', '5']]]] };
  };
  const st = [mk([[0, 0], [8, 3], [2, 8], [9, 12]])];
  assert.equal(await recognizeHandwriting(st, st, { online: true, lang: 'mix' }), 'ء');
  // without a hamza option from the Arabic reader, English keeps a genuine "S"
  (globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => ({
    ok: true,
    json: async () => ['SUCCESS', [['id', /itc=ar-/.test(url) ? ['ع', 'و', 'ر'] : ['S', 's', 'Ss']]]],
  });
  assert.equal(await recognizeHandwriting(st, st, { online: true, lang: 'mix' }), 'S');
});

test('English-looking junk cannot beat a real Arabic reading', () => {
  const ar = scoreCandidates(['مرحبا', 'مرحبًا', 'مرجبا', 'مرحيا']); // variants differ by dots
  const junk = scoreCandidates(['lsrtbp', 'lsrtbq', 'lsrtbp.', 'lsrtbg']); // tightly agreeing but not English
  assert.ok(ar > junk, `${ar} vs ${junk}`);
  assert.ok(scoreCandidates(['hello world', 'hello word', 'hella world']) > 0.6);
});

test('أ written as hamza + alef is joined into one letter', async () => {
  assert.equal(joinHamzaAlef('ء ا'), 'أ');
  assert.equal(joinHamzaAlef('ءا'), 'أ');
  assert.equal(joinHamzaAlef('أحمد'), 'أحمد');
  assert.equal(joinHamzaAlef('سماء'), 'سماء'); // alef then hamza is a real ending and stays
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US', onLine: true }, configurable: true });
  (globalThis as unknown as { fetch: unknown }).fetch = async () => ({ ok: true, json: async () => ['SUCCESS', [['id', ['ء ا', 'ء', 'ا']]]] });
  const st = [mk([[0, 0], [5, 40]]), mk([[2, -12], [6, -10]])];
  assert.equal(await recognizeHandwriting(st, st, { online: true, lang: 'ar' }), 'أ');
});
