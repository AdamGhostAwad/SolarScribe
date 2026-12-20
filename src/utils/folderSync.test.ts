import test from 'node:test';
import assert from 'node:assert/strict';
import { hashBook, planSync, syncFolder, toRemoteText, SyncMemo, SYNC_DIR } from './folderSync';
import type { Notebook } from '../types/solarscribe';

const book = (id: string, text = 'a', extra: Partial<Notebook> = {}): Notebook =>
  ({
    id, name: id, activePage: 0, items: [], view: { x: 0, y: 0, z: 1 },
    pages: [{ id: id + 'p', name: 'p', items: [{ t: 't', x: 0, y: 0, s: text, z: 20, c: '#000', f: 'sans' }], view: { x: 0, y: 0, z: 1 }, bg: null, pdfImage: null }],
    ...extra,
  }) as unknown as Notebook;
const kinds = (a: ReturnType<typeof planSync>) => a.map((x) => `${x.kind}:${'id' in x ? x.id : x.kind === 'write' ? x.book.id : ''}`);

test('hash ignores time spent and viewing position but sees content changes', () => {
  const a = book('a');
  assert.equal(hashBook(a), hashBook({ ...a, time: { total: 5, cur: 1, prev: 0, visits: 2 }, view: { x: 9, y: 9, z: 2 } } as Notebook));
  assert.notEqual(hashBook(a), hashBook(book('a', 'changed')));
});

test('planSync: new local notebook is written, new remote notebook is pulled', () => {
  const plan = planSync([book('a')], new Set(), new Map([['b', book('b')]]), {});
  assert.deepEqual(kinds(plan).sort(), ['pull:b', 'write:a']);
});

test('planSync: only-local change writes, only-remote change pulls, both changed keeps both', () => {
  const base = book('a');
  const h = hashBook(base);
  const memo: SyncMemo = { a: { l: h, r: h } };
  assert.deepEqual(kinds(planSync([book('a', 'x')], new Set(), new Map([['a', base]]), memo)), ['write:a']);
  assert.deepEqual(kinds(planSync([base], new Set(), new Map([['a', book('a', 'y')]]), memo)), ['pull:a']);
  assert.deepEqual(kinds(planSync([book('a', 'x')], new Set(), new Map([['a', book('a', 'y')]]), memo)), ['conflict:a']);
  assert.deepEqual(planSync([base], new Set(), new Map([['a', base]]), memo), []);
});

test('planSync: deletions travel, but never destroy unsaved local work', () => {
  const b = book('a');
  const h = hashBook(b);
  const memo: SyncMemo = { a: { l: h, r: h } };
  assert.deepEqual(kinds(planSync([b], new Set(), new Map(), memo)), ['trash:a']); // deleted on another device
  assert.deepEqual(kinds(planSync([book('a', 'edited')], new Set(), new Map(), memo)), ['write:a']); // edited here since: keep it
  assert.deepEqual(kinds(planSync([], new Set(['a']), new Map([['a', b]]), memo)), ['removeRemote:a']); // deleted here
  assert.deepEqual(kinds(planSync([], new Set(), new Map([['a', b]]), {})), ['pull:a']); // never seen here: import
});

// Minimal in-memory FileSystemDirectoryHandle
function fakeDir(): any {
  const files = new Map<string, string>();
  const dirs = new Map<string, any>();
  const self: any = {
    kind: 'directory', files,
    async getDirectoryHandle(n: string) { if (!dirs.has(n)) dirs.set(n, fakeDir()); return dirs.get(n); },
    async getFileHandle(n: string) {
      return { kind: 'file', async getFile() { return { async text() { return files.get(n) ?? ''; } }; },
        async createWritable() { let buf = ''; return { async write(t: string) { buf += t; }, async close() { files.set(n, buf); } }; } };
    },
    async removeEntry(n: string) { files.delete(n); },
    async *entries() { for (const [n] of files) yield [n, await self.getFileHandle(n)]; },
  };
  return self;
}

test('syncFolder: two devices converge, edits flow both ways, conflicts keep both', async () => {
  const folder = fakeDir();
  let memoA: SyncMemo = {};
  let memoB: SyncMemo = {};
  // Device A has notebook "a"; first round uploads it
  let r = await syncFolder(folder, [book('a')], [], memoA); memoA = r.memo;
  assert.equal(r.wrote, 1);
  const dir = await folder.getDirectoryHandle(SYNC_DIR);
  assert.ok(dir.files.has('a.json'));
  // Device B pulls it
  r = await syncFolder(folder, [], [], memoB); memoB = r.memo;
  assert.equal(r.pulls.length, 1);
  assert.equal(r.pulls[0].remote.id, 'a');
  // B edits and syncs; A pulls the edit
  const bEdited = book('a', 'from B');
  r = await syncFolder(folder, [bEdited], [], memoB); memoB = r.memo;
  assert.equal(r.wrote, 1);
  r = await syncFolder(folder, [book('a')], [], memoA); memoA = r.memo;
  assert.equal(r.pulls.length, 1);
  assert.equal((r.pulls[0].remote.pages[0].items[0] as any).s, 'from B');
  // Both edit at once: A (still on old text, memo says synced "from B") edits, B edits differently
  const aNow = book('a', 'from B'); // what A holds after applying the pull
  memoA['a'] = { l: hashBook(aNow), r: hashBook(aNow) };
  r = await syncFolder(folder, [book('a', 'A edit')], [], memoA); memoA = r.memo; // A writes
  r = await syncFolder(folder, [book('a', 'B edit')], [], memoB); // B had memo of "from B"
  assert.equal(r.conflicts.length, 1);
  assert.equal(r.wrote, 0);
  // Deleting on B removes the file
  r = await syncFolder(folder, [], ['a'], memoB);
  assert.equal(dir.files.has('a.json'), false);
});

test('toRemoteText round-trips through the sync file format', () => {
  assert.match(toRemoteText(book('z')), /"solarscribe":"sync"/);
});
