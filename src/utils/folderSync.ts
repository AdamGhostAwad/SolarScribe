/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { Notebook } from '../types/solarscribe';
import { cleanBook } from './storage';

/**
 * Two-way folder sync. Pick a folder that a service like Google Drive, OneDrive, iCloud or Syncthing
 * keeps in step between your devices; every notebook becomes one file in a "Solarscribe sync"
 * subfolder, and each Solarscribe (the website or an app) writes its changes there and pulls the
 * others' changes in. Nothing is uploaded by Solarscribe itself, and no notebook is ever overwritten
 * silently: when both sides changed, the other side's version is kept as a separate notebook.
 */
export const SYNC_DIR = 'Solarscribe sync';
export const SYNC_KEY = 'ss-sync';
const MEMO_KEY = 'ss-sync-memo';

/** What each notebook looked like the last time both sides agreed (hashes of local and remote). */
export type SyncMemo = Record<string, { l: string; r: string }>;

/** Fast 53-bit string hash (cyrb53). Not cryptographic, only used to notice changes. */
function hash(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Content hash that ignores things that change just by looking at a notebook (time spent, scroll and zoom). */
export function hashBook(b: Notebook): string {
  return hash(
    JSON.stringify({
      id: b.id,
      name: b.name,
      pin: b.pin || 0,
      pages: b.pages.map((p) => ({ id: p.id, name: p.name, items: p.items, bg: p.bg, pdfImage: p.pdfImage })),
    })
  );
}

export const toRemoteText = (b: Notebook): string => JSON.stringify({ solarscribe: 'sync', v: 1, book: b });

export function fromRemoteText(text: string): Notebook | null {
  try {
    const o = JSON.parse(text);
    return o && o.solarscribe === 'sync' ? cleanBook(o.book) : null;
  } catch {
    return null;
  }
}

export type SyncAction =
  | { kind: 'write'; book: Notebook; hash: string }
  | { kind: 'pull'; id: string; remote: Notebook; localHash: string; remoteHash: string }
  | { kind: 'conflict'; id: string; remote: Notebook; remoteHash: string }
  | { kind: 'trash'; id: string }
  | { kind: 'removeRemote'; id: string };

/** Pure merge rules. `trashed` are ids the user deleted here (still in Recently deleted). */
export function planSync(local: Notebook[], trashed: Set<string>, remote: Map<string, Notebook>, memo: SyncMemo): SyncAction[] {
  const out: SyncAction[] = [];
  const localIds = new Set(local.map((b) => b.id));
  for (const b of local) {
    const lh = hashBook(b);
    const r = remote.get(b.id);
    const m = memo[b.id];
    if (!r) {
      // Gone from the folder. If it was there before and is untouched here, it was deleted elsewhere.
      if (m && m.l === lh) out.push({ kind: 'trash', id: b.id });
      else out.push({ kind: 'write', book: b, hash: lh });
      continue;
    }
    const rh = hashBook(r);
    if (lh === rh) {
      if (!m || m.l !== lh || m.r !== rh) out.push({ kind: 'write', book: b, hash: lh }); // records agreement, rewrites identical content
      continue;
    }
    const lc = !m || m.l !== lh;
    const rc = !m || m.r !== rh;
    if (lc && !rc) out.push({ kind: 'write', book: b, hash: lh });
    else if (!lc && rc) out.push({ kind: 'pull', id: b.id, remote: r, localHash: lh, remoteHash: rh });
    else out.push({ kind: 'conflict', id: b.id, remote: r, remoteHash: rh });
  }
  remote.forEach((r, id) => {
    if (localIds.has(id)) return;
    if (trashed.has(id) || memo[id]) out.push({ kind: 'removeRemote', id }); // deleted here
    else out.push({ kind: 'pull', id, remote: r, localHash: '', remoteHash: hashBook(r) }); // new from another device
  });
  return out;
}

export function loadMemo(): SyncMemo {
  try {
    const o = JSON.parse(localStorage.getItem(MEMO_KEY) || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}
export function saveMemo(m: SyncMemo): void {
  try {
    localStorage.setItem(MEMO_KEY, JSON.stringify(m));
  } catch {
    /* not critical: the next sync treats notebooks as unknown and keeps both versions on any difference */
  }
}

export interface SyncResult {
  /** Notebooks to bring into the app (new, or replacing the local one with the same id). */
  pulls: { remote: Notebook; localHash: string }[];
  /** Other-device versions kept as separate notebooks because both sides changed. */
  conflicts: Notebook[];
  trashIds: string[];
  wrote: number;
  memo: SyncMemo;
}

type Dir = FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemHandle]> };

async function readRemote(dir: Dir): Promise<Map<string, Notebook>> {
  const out = new Map<string, Notebook>();
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !name.endsWith('.json')) continue;
    try {
      const f = await (h as FileSystemFileHandle).getFile();
      const b = fromRemoteText(await f.text());
      if (b && `${b.id}.json` === name) out.set(b.id, b);
    } catch {
      /* a file still being written by the sync service: next round */
    }
  }
  return out;
}

async function writeText(dir: Dir, name: string, text: string): Promise<void> {
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(text);
  await w.close();
}

/** Runs one sync round against the folder. Writes to the folder happen here; changes to the app are returned. */
export async function syncFolder(root: FileSystemDirectoryHandle, local: Notebook[], trashed: string[], memo: SyncMemo): Promise<SyncResult> {
  const dir = (await root.getDirectoryHandle(SYNC_DIR, { create: true })) as Dir;
  const remote = await readRemote(dir);
  const actions = planSync(local, new Set(trashed), remote, memo);
  const next: SyncMemo = { ...memo };
  const res: SyncResult = { pulls: [], conflicts: [], trashIds: [], wrote: 0, memo: next };
  for (const a of actions) {
    if (a.kind === 'write') {
      await writeText(dir, `${a.book.id}.json`, toRemoteText(a.book));
      next[a.book.id] = { l: a.hash, r: a.hash };
      res.wrote++;
    } else if (a.kind === 'pull') {
      res.pulls.push({ remote: a.remote, localHash: a.localHash });
      next[a.id] = { l: a.remoteHash, r: a.remoteHash };
    } else if (a.kind === 'conflict') {
      res.conflicts.push(a.remote);
      // Local stays; marking the remote as already seen makes the next round upload the local version.
      next[a.id] = { l: 'conflict', r: a.remoteHash };
    } else if (a.kind === 'trash') {
      res.trashIds.push(a.id);
      delete next[a.id];
    } else {
      await dir.removeEntry(`${a.id}.json`).catch(() => undefined);
      delete next[a.id];
    }
  }
  return res;
}
