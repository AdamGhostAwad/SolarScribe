import test from 'node:test';
import assert from 'node:assert/strict';
import { recognizeHandwriting, resolveRecogLang } from './recognition';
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

test('resolveRecogLang: explicit choice wins, auto follows the browser', () => {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ar-EG' }, configurable: true });
  assert.equal(resolveRecogLang('auto'), 'ar');
  assert.equal(resolveRecogLang('en'), 'en');
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
  assert.equal(resolveRecogLang('auto'), 'en');
  assert.equal(resolveRecogLang('ar'), 'ar');
  assert.equal(resolveRecogLang(undefined), 'en');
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
