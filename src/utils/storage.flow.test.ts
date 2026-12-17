/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory IndexedDB + localStorage so the real save()/load() code can run in Node.
const g = globalThis as unknown as Record<string, unknown>;
const data = new Map<string, unknown>();
let idbBroken = false;
const ls = new Map<string, string>();
g.localStorage = {
  getItem: (k: string) => (ls.has(k) ? ls.get(k)! : null),
  setItem: (k: string, v: string) => void ls.set(k, String(v)),
  removeItem: (k: string) => void ls.delete(k),
};
g.indexedDB = {
  open() {
    const r: Record<string, unknown> = {};
    queueMicrotask(() => {
      const db = {
        transaction() {
          if (idbBroken) throw new Error('idb down');
          const tx: Record<string, unknown> = {};
          tx.objectStore = () => ({
            get(k: string) {
              const q: Record<string, unknown> = { result: data.get(k) };
              queueMicrotask(() => (q.onsuccess as () => void)?.());
              return q;
            },
            put(v: unknown, k: string) {
              data.set(k, v);
              queueMicrotask(() => (tx.oncomplete as () => void)?.());
            },
          });
          return tx;
        },
      };
      r.result = db;
      (r.onsuccess as () => void)?.();
    });
    return r;
  },
};

const mk = (name: string) => JSON.stringify({ books: [{ id: name, name, pages: [] }], cur: name });

test('save then load returns the saved data from IndexedDB', async () => {
  const { SolarscribeStore } = await import('./storage');
  const s = new SolarscribeStore();
  await s.save(mk('A'));
  const out = await new SolarscribeStore().load();
  assert.equal(out?.books[0].id, 'A');
});

test('newer localStorage fallback beats an older IndexedDB copy, then is cleaned up', async () => {
  const { SolarscribeStore } = await import('./storage');
  const s = new SolarscribeStore();
  await s.save(mk('OLD')); // reaches IndexedDB
  await new Promise((r) => setTimeout(r, 5));
  ls.set('solarscribe', mk('NEW')); // what the fallback writes when IndexedDB fails
  ls.set('solarscribe-at', String(Date.now() + 1000));
  const out = await new SolarscribeStore().load();
  assert.equal(out?.books[0].id, 'NEW');
  await s.save(mk('NEWEST')); // IndexedDB works again
  assert.equal(ls.has('solarscribe'), false);
  assert.equal((await new SolarscribeStore().load())?.books[0].id, 'NEWEST');
});

test('save falls back to localStorage when IndexedDB is unavailable', async () => {
  const { SolarscribeStore } = await import('./storage');
  idbBroken = true;
  await new Promise((r) => setTimeout(r, 5));
  const s = new SolarscribeStore();
  try {
    await s.save(mk('LS'));
  } finally {
    idbBroken = false;
  }
  assert.equal(JSON.parse(ls.get('solarscribe')!).books[0].id, 'LS');
});

test('unreadable saved data is never overwritten by a blank start', async () => {
  const { SolarscribeStore } = await import('./storage');
  ls.delete('solarscribe');
  ls.delete('solarscribe-at');
  await new SolarscribeStore().save(mk('KEEP')); // real notes in IndexedDB
  idbBroken = true;
  const s = new SolarscribeStore();
  let out;
  try {
    out = await s.load(); // IndexedDB cannot be read right now
  } finally {
    idbBroken = false;
  }
  assert.equal(out, null);
  assert.equal(s.loadFailed, true);
  await assert.rejects(() => s.save(mk('DEMO')), /unreadable/); // the demo notebooks must not replace them
  assert.equal((await new SolarscribeStore().load())?.books[0].id, 'KEEP');
});

const reset = () => {
  data.clear();
  ls.clear();
};
const book = (id: string, items: unknown[] = [], extra: Record<string, unknown> = {}) => ({
  id,
  name: id,
  pages: [{ id: id + 'p', name: 'Page 1', items, view: { x: 0, y: 0, z: 1 }, bg: null, pdfImage: null }],
  activePage: 0,
  ...extra,
});

test('damaged items and a bad current-notebook id are cleaned on load', async () => {
  reset();
  const { SolarscribeStore } = await import('./storage');
  const good = { t: 't', x: 1, y: 2, s: 'ok', c: 'ink', z: 20 };
  await new SolarscribeStore().save(JSON.stringify({ books: [book('A', [good, { t: 's', p: [], w: 3 }, { t: 'zzz' }])], cur: 'missing' }));
  const out = await new SolarscribeStore().load();
  assert.equal(out?.cur, 'A');
  assert.equal(out?.books[0].pages[0].items.length, 1);
});

test('recently deleted notebooks survive 30 days, then disappear', async () => {
  reset();
  const { SolarscribeStore } = await import('./storage');
  const now = Date.now();
  await new SolarscribeStore().save(
    JSON.stringify({
      books: [book('A')],
      cur: 'A',
      trash: [book('NEW', [], { deletedAt: now - 2 * 86400000 }), book('OLD', [], { deletedAt: now - 31 * 86400000 })],
    })
  );
  const out = await new SolarscribeStore().load();
  assert.deepEqual(out?.trash?.map((b) => b.id), ['NEW']);
});

test('three older copies are kept and used when the newest are unreadable', async () => {
  reset();
  const { SolarscribeStore } = await import('./storage');
  const s = new SolarscribeStore();
  for (const id of ['A', 'B', 'C', 'D', 'BROKEN']) {
    ls.set('solarscribe-prevat', '0'); // make every save rotate the older copies
    await s.save(id === 'BROKEN' ? 'not json' : JSON.stringify({ books: [book(id)], cur: id }));
  }
  assert.equal((await new SolarscribeStore().load())?.cur, 'D');
  data.set('notebooks.prev', 'garbage');
  assert.equal((await new SolarscribeStore().load())?.cur, 'C');
  data.set('notebooks.prev2', 'garbage');
  assert.equal((await new SolarscribeStore().load())?.cur, 'B');
});

test('backup nudge counts from first use when there was never a backup', async () => {
  reset();
  const { SolarscribeStore } = await import('./storage');
  const s = new SolarscribeStore();
  assert.equal(s.backupDays(), 0);
  ls.set('solarscribe-firstrun', String(Date.now() - 20 * 86400000));
  assert.equal(s.backupDays(), 20);
  s.markBackup();
  assert.equal(s.backupDays(), 0);
});
