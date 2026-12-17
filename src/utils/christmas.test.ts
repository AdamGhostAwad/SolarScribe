/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enabledByUser, inChristmasSeason } from './christmas';

test('Christmas season runs 1 Dec through the end of 7 Jan (local time)', () => {
  assert.equal(inChristmasSeason(new Date(2026, 10, 30, 23, 59, 59)), false);
  assert.equal(inChristmasSeason(new Date(2026, 11, 1, 0, 0, 0)), true);
  assert.equal(inChristmasSeason(new Date(2026, 11, 25, 12)), true);
  assert.equal(inChristmasSeason(new Date(2027, 0, 1, 0, 0, 0)), true);
  assert.equal(inChristmasSeason(new Date(2027, 0, 7, 23, 59, 59, 999)), true);
  assert.equal(inChristmasSeason(new Date(2027, 0, 8, 0, 0, 0)), false);
  assert.equal(inChristmasSeason(new Date(2027, 5, 15)), false);
});

function withStorage(impl: unknown, fn: () => void) {
  const g = globalThis as unknown as { localStorage?: unknown };
  const prev = g.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { value: impl, configurable: true, writable: true });
  try {
    fn();
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: prev, configurable: true, writable: true });
  }
}

test('Christmas theme is opt-in: only an explicit "on" turns it on', () => {
  const store = (v: string | null) => ({ getItem: () => v });
  withStorage(store(null), () => assert.equal(enabledByUser(), false));
  withStorage(store('off'), () => assert.equal(enabledByUser(), false));
  withStorage(store('nonsense'), () => assert.equal(enabledByUser(), false));
  withStorage(store('on'), () => assert.equal(enabledByUser(), true));
  withStorage(
    {
      getItem: () => {
        throw new Error('blocked');
      },
    },
    () => assert.equal(enabledByUser(), false)
  );
});

test('Christmas cursors only exist under data-xmas, for mouse users, with safe fallbacks', () => {
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('@media (any-hover: hover) and (any-pointer: fine)'));
  for (const name of ['leaf', 'leaf-hot']) {
    assert.ok(new RegExp(`--ss-cur-${name}: url\\("data:image/svg\\+xml,[^"]+"\\);`).test(block), `--ss-cur-${name} image defined`);
  }
  // the click point is the leaf tip (2 2), never the middle of the image
  for (const [name, fallback] of [
    ['arrow', 'default'],
    ['point', 'pointer'],
    ['draw', 'crosshair'],
  ]) {
    const m = block.match(new RegExp(`--ss-cur-${name}: var\\(--ss-cur-leaf(-hot)?\\) 2 2, ${fallback};`));
    assert.ok(m, `--ss-cur-${name} uses hotspot 2 2 and fallback ${fallback}`);
  }
  // every rule that sets a cursor is scoped to the theme attribute, so turning the theme off removes them all
  const rules = [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /(^|[;\s])cursor\s*:/.test(m[2]));
  assert.equal(rules.length, 3, 'root + clickable + crosshair rules');
  for (const m of rules) assert.ok(m[1].trim().startsWith(':root[data-xmas]'), `scoped: ${m[1].trim().slice(0, 40)}`);
  // the drawing canvas must fall back to the plain cursors when the vars are not defined
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.ok(app.includes("'var(--ss-cur-draw, crosshair)'"));
});
