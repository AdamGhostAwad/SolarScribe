/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import {
  CanvasItem,
  Notebook,
  NotebookPage,
  Prefs,
  SolarscribeState,
  ViewState,
} from '../types/solarscribe';

const DB = 'solarscribe-db';
const STORE = 'kv';
const KEY = 'notebooks';
const PREV = 'notebooks.prev';
const PREV2 = 'notebooks.prev2';
const PREV3 = 'notebooks.prev3';
const FOLDER = 'folder.handle';
export const TRASH_MAX = 10;
export const TRASH_DAYS = 30;
const LS = 'solarscribe';
const REV = 'solarscribe-rev';
const PREVAT = 'solarscribe-prevat';
const AT = 'notebooks.at';
const LSAT = 'solarscribe-at';

const TAB = Math.random().toString(36).slice(2);
let seen: string | null = null;
try {
  seen = localStorage.getItem(REV);
} catch {
  // ignore
}

export const uid = (): string => {
  try {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  } catch {
    return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }
};

export function mkNotebook(name: string): Notebook {
  const page: NotebookPage = {
    id: uid(),
    name: 'Page 1',
    items: [],
    view: { x: 0, y: 0, z: 1 },
    bg: null,
    pdfImage: null,
  };
  const book: Notebook = {
    id: uid(),
    name,
    pages: [page],
    activePage: 0,
    items: page.items,
    view: page.view,
    bg: page.bg,
  };
  initPages(book);
  return book;
}

export function initPages(book: Notebook): void {
  if (!book.pages || !book.pages.length) {
    book.pages = [
      {
        id: uid(),
        name: 'Page 1',
        items: book.items || [],
        view: book.view || { x: 0, y: 0, z: 1 },
        bg: book.bg || null,
        pdfImage: null,
      },
    ];
  }
  book.activePage = Math.max(0, Math.min(book.activePage || 0, book.pages.length - 1));
  for (const key of ['items', 'view', 'bg'] as const) {
    try {
      const d = Object.getOwnPropertyDescriptor(book, key);
      if (!d || d.configurable) {
        Object.defineProperty(book, key, {
          configurable: true,
          // Not enumerable: the active page's data already lives in `pages`; listing it again would save it twice.
          enumerable: false,
          get() {
            return this.pages[this.activePage || 0][key];
          },
          set(v) {
            this.pages[this.activePage || 0][key] = v;
          },
        });
      }
    } catch {
      // ignore
    }
  }
}


export function cleanBook(b: unknown): Notebook | null {
  const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o);
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  const pt = (q: unknown): boolean => Array.isArray(q) && q.length >= 2 && num(q[0]) && num(q[1]);
  const okItem = (o: unknown): boolean => {
    if (!isObj(o) || typeof o.t !== 'string') return false;
    switch (o.t) {
      case 's':
        return Array.isArray(o.p) && o.p.length > 0 && o.p.every(pt) && num(o.w);
      case 'h':
        return num(o.x) && num(o.y) && num(o.x2) && num(o.y2) && typeof o.k === 'string';
      case 't':
        return num(o.x) && num(o.y) && typeof o.s === 'string' && num(o.z);
      case 'img':
        return num(o.x) && num(o.y) && num(o.w) && num(o.h) && typeof o.src === 'string';
      default:
        return false;
    }
  };
  const itemsOf = (a: unknown): CanvasItem[] => (Array.isArray(a) ? (a.filter(okItem) as unknown as CanvasItem[]) : []);
  const vw = (v: unknown): ViewState =>
    isObj(v) && num(v.x) && num(v.y) && num(v.z) && v.z > 0 ? { x: v.x, y: v.y, z: v.z } : { x: 0, y: 0, z: 1 };
  const sid = (v: unknown): string => (typeof v === 'string' && v ? v : uid());

  if (!isObj(b)) return null;
  const name = typeof b.name === 'string' ? b.name : 'Untitled';
  const activePage = typeof b.activePage === 'number' && Number.isInteger(b.activePage) && b.activePage >= 0 ? b.activePage : 0;
  let pages: NotebookPage[] = [];
  if (Array.isArray(b.pages) && b.pages.length) {
    pages = b.pages.filter(isObj).map((p) => ({
      id: sid(p.id),
      name: typeof p.name === 'string' ? p.name : 'Page',
      items: itemsOf(p.items),
      view: vw(p.view),
      bg: isObj(p.bg) ? (p.bg as unknown as NotebookPage['bg']) : null,
      pdfImage: typeof p.pdfImage === 'string' ? p.pdfImage : null,
    }));
    if (!pages.length) return null;
  } else {
    pages = [
      {
        id: uid(),
        name: 'Page 1',
        items: itemsOf(b.items),
        view: vw(b.view),
        bg: isObj(b.bg) ? (b.bg as unknown as NotebookPage['bg']) : null,
        pdfImage: null,
      },
    ];
  }
  const book: Notebook = {
    id: sid(b.id),
    name,
    pages,
    activePage,
    items: pages[0].items,
    view: pages[0].view,
    bg: pages[0].bg,
    ...(isObj(b.time) ? { time: b.time as unknown as Notebook['time'] } : {}),
    ...(num(b.deletedAt) ? { deletedAt: b.deletedAt } : {}),
    ...(num(b.pin) ? { pin: b.pin } : {}),
  };
  initPages(book);
  return book;
}

export const DEFAULT_PREFS: Prefs = {
  sm: 0.35,
  fav: [null, null, null, null],
  eh: 0,
  em: 1,
  es: 10,
  pv: 2,
  as: 1,
  sc: 0,
  ac: 0,
  af: 'indie',
  rm: 1,
  rl: 'mix',
  lc: '#ff3b30',
  ll: 'auto',
  lt: 4,
  pm: 1,
  br: 'fn',
  tg: 1,
};

export function loadPrefs(): Prefs {
  const p = { ...DEFAULT_PREFS, fav: [...DEFAULT_PREFS.fav] };
  try {
    const raw = localStorage.getItem('solarscribe-prefs');
    if (raw) {
      const j = JSON.parse(raw) as Record<string, unknown>;
      if (j && typeof j === 'object' && !Array.isArray(j)) {
        for (const k of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
          const v = j[k];
          if (k === 'fav') {
            if (Array.isArray(v)) p.fav = DEFAULT_PREFS.fav.map((_, i) => (v[i] ?? null) as Prefs['fav'][number]);
          } else if (typeof v === typeof DEFAULT_PREFS[k] && (typeof v !== 'number' || Number.isFinite(v))) {
            (p as unknown as Record<string, unknown>)[k] = v;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  if (p.pv !== 2) {
    p.em = 1;
    p.pv = 2;
    p.es = p.es || 10;
    savePrefs(p);
  }
  return p;
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem('solarscribe-prefs', JSON.stringify(p));
  } catch {
    // ignore
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  const p = new Promise<IDBDatabase>((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('IndexedDB unavailable'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE);
    };
    r.onsuccess = () => {
      const d = r.result;
      d.onversionchange = () => {
        d.close();
        dbPromise = null;
      };
      d.onclose = () => {
        dbPromise = null;
      };
      res(d);
    };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
  p.catch(() => {
    if (dbPromise === p) dbPromise = null;
  });
  dbPromise = p;
  return p;
}

async function idbGet<T>(k: string): Promise<T | undefined> {
  const d = await openDb();
  return new Promise((res, rej) => {
    const q = d.transaction(STORE).objectStore(STORE).get(k);
    q.onsuccess = () => res(q.result as T | undefined);
    q.onerror = () => rej(q.error);
  });
}

async function idbPut(k: string, v: unknown): Promise<void> {
  const d = await openDb();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(v, k);
    t.oncomplete = () => res();
    t.onerror = t.onabort = () => rej(t.error);
  });
}

function parseState(s: string | null | undefined): SolarscribeState | null {
  if (!s) return null;
  try {
    const o = JSON.parse(s) as SolarscribeState;
    if (!o || !Array.isArray(o.books)) return null;
    // Clean what was read so one damaged item cannot break drawing or saving.
    const books = o.books.map((b) => cleanBook(b)).filter((b): b is Notebook => !!b);
    if (!books.length) return null;
    const cutoff = Date.now() - TRASH_DAYS * 86400000;
    const trash = (Array.isArray(o.trash) ? o.trash : [])
      .map((b) => cleanBook(b))
      .filter((b): b is Notebook => !!b && (b.deletedAt ?? 0) > cutoff)
      .slice(0, TRASH_MAX);
    return { books, cur: books.some((b) => b.id === o.cur) ? o.cur : books[0].id, ...(trash.length ? { trash } : {}) };
  } catch {
    return null;
  }
}

function readLsCopy(): { state: SolarscribeState; at: number } | null {
  try {
    const state = parseState(localStorage.getItem(LS));
    return state ? { state, at: Number(localStorage.getItem(LSAT) || '0') } : null;
  } catch {
    return null;
  }
}

function pingRevision(): void {
  try {
    const v = `${TAB}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(REV, v);
    seen = v;
  } catch {
    // ignore
  }
}

export class SolarscribeStore {
  ratio = 0;
  stale = false;
  folder: FileSystemDirectoryHandle | null = null;
  folderOk = false;
  folderSupported = typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  onStale: (() => void) | null = null;
  /** True when saved data exists but could not be read. Saving is blocked so it is never overwritten by a blank start. */
  loadFailed = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === REV && e.newValue && e.newValue !== seen) {
          this.markStale();
        }
      });
    }
  }

  private markStale(): void {
    if (this.stale) return;
    this.stale = true;
    try {
      this.onStale?.();
    } catch {
      // ignore
    }
  }

  checkStale(): boolean {
    if (this.stale) return true;
    try {
      const c = localStorage.getItem(REV);
      if (c && c !== seen) {
        this.markStale();
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }

  async load(): Promise<SolarscribeState | null> {
    this.loadFailed = false;
    try {
      const raw = await idbGet<string>(KEY);
      const parsed = parseState(raw);
      if (raw && !parsed) await idbPut(KEY + '-unreadable', raw).catch(() => undefined); // keep what we could not parse
      const idbAt = Number((await idbGet<number>(AT).catch(() => 0)) || 0);
      const lsCopy = readLsCopy();
      if (lsCopy && (!parsed || lsCopy.at > idbAt)) return lsCopy.state;
      if (parsed) return parsed;
      for (const k of [PREV, PREV2, PREV3]) {
        const older = parseState(await idbGet<string>(k).catch(() => undefined));
        if (older) return older;
      }
    } catch {
      // fallback to localStorage
      const fallback = readLsCopy()?.state ?? null;
      if (!fallback) this.loadFailed = true; // the saved notes may exist but cannot be read right now
      return fallback;
    }
    return readLsCopy()?.state ?? null;
  }

  async save(serialized: string): Promise<void> {
    if (this.checkStale()) throw new Error('stale');
    if (this.loadFailed) throw new Error('unreadable');
    pingRevision();
    try {
      const prevAt = Number(localStorage.getItem(PREVAT) || '0');
      if (Date.now() - prevAt > 6 * 3600 * 1000) {
        // Keep three older copies, rotated every 6 hours, so a mistake is still recoverable a day later.
        const cur = await idbGet<string>(KEY).catch(() => undefined);
        if (cur) {
          const p1 = await idbGet<string>(PREV).catch(() => undefined);
          const p2 = await idbGet<string>(PREV2).catch(() => undefined);
          if (p2) await idbPut(PREV3, p2).catch(() => undefined);
          if (p1) await idbPut(PREV2, p1).catch(() => undefined);
          await idbPut(PREV, cur).catch(() => undefined);
        }
        localStorage.setItem(PREVAT, String(Date.now()));
      }
      await idbPut(KEY, serialized);
      await idbPut(AT, Date.now()).catch(() => undefined);
      try {
        localStorage.removeItem(LS);
        localStorage.removeItem(LSAT);
      } catch {
        // ignore
      }
      try {
        if (navigator.storage?.estimate) {
          const est = await navigator.storage.estimate();
          if (est.quota && est.usage != null) this.ratio = est.usage / est.quota;
        }
      } catch {
        // ignore
      }
    } catch {
      try {
        localStorage.setItem(LS, serialized);
        localStorage.setItem(LSAT, String(Date.now()));
      } catch {
        throw new Error('storage full');
      }
    }
    if (this.folder && this.folderOk) {
      this.backupSoon(serialized);
    }
  }

  markBackup(): void {
    try {
      localStorage.setItem('solarscribe-lastbackup', String(Date.now()));
    } catch {
      // ignore
    }
  }

  /** Days since the last backup, or since first use if there never was one (so a nudge can appear). */
  backupDays(): number {
    try {
      let t = Number(localStorage.getItem('solarscribe-lastbackup') || '0');
      if (!t) {
        t = Number(localStorage.getItem('solarscribe-firstrun') || '0');
        if (!t) {
          localStorage.setItem('solarscribe-firstrun', String(Date.now()));
          return 0;
        }
      }
      return Math.max(0, Math.floor((Date.now() - t) / 86400000));
    } catch {
      return 0;
    }
  }

  /** Re-open the backup folder chosen in an earlier session (the browser may ask permission again). */
  async restoreFolder(): Promise<void> {
    try {
      const h = await idbGet<FileSystemDirectoryHandle | null>(FOLDER);
      if (!h) return;
      this.folder = h;
      const q = (h as FileSystemDirectoryHandle & { queryPermission?: (o: { mode: string }) => Promise<string> }).queryPermission;
      this.folderOk = q ? (await q.call(h, { mode: 'readwrite' })) === 'granted' : false;
    } catch {
      // ignore
    }
  }

  async pickFolder(): Promise<void> {
    const win = window as Window & { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> };
    if (!win.showDirectoryPicker) throw new Error('unsupported');
    this.folder = await win.showDirectoryPicker();
    this.folderOk = true;
    await idbPut(FOLDER, this.folder).catch(() => undefined);
  }

  async reconnectFolder(): Promise<boolean> {
    if (!this.folder) return false;
    const h = this.folder as FileSystemDirectoryHandle & {
      requestPermission?: (opts: { mode: string }) => Promise<string>;
    };
    if (h.requestPermission) {
      const perm = await h.requestPermission({ mode: 'readwrite' });
      this.folderOk = perm === 'granted';
      return this.folderOk;
    }
    return this.folderOk;
  }

  private lastFolderWrite = 0;
  private folderTimer: ReturnType<typeof setTimeout> | null = null;

  /** Writes at most every 15 s (the newest copy always follows), so big notebooks do not hammer the disk. */
  backupSoon(serialized: string): void {
    const wait = this.lastFolderWrite + 15000 - Date.now();
    if (this.folderTimer) clearTimeout(this.folderTimer);
    this.folderTimer = null;
    if (wait <= 0) {
      void this.backupNow(serialized);
    } else {
      this.folderTimer = setTimeout(() => void this.backupNow(serialized), wait);
    }
  }

  async backupNow(serialized: string): Promise<boolean> {
    if (!this.folder) return false;
    this.lastFolderWrite = Date.now();
    try {
      const fh = await this.folder.getFileHandle('solarscribe-auto-backup.json', { create: true });
      const w = await fh.createWritable();
      await w.write(serialized);
      await w.close();
      this.folderOk = true;
      this.markBackup();
    } catch {
      this.folderOk = false;
      return false;
    }
    await this.dailyCopy(serialized);
    return true;
  }

  /** One dated copy per day, newest 7 kept, so an old good copy survives a bad day. */
  private async dailyCopy(serialized: string): Promise<void> {
    try {
      const day = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem('solarscribe-dailybackup') === day || !this.folder) return;
      const fh = await this.folder.getFileHandle(`solarscribe-backup-${day}.json`, { create: true });
      const w = await fh.createWritable();
      await w.write(serialized);
      await w.close();
      localStorage.setItem('solarscribe-dailybackup', day);
      const dir = this.folder as FileSystemDirectoryHandle & { entries?: () => AsyncIterable<[string, unknown]> };
      if (!dir.entries) return;
      const names: string[] = [];
      for await (const [name] of dir.entries()) if (/^solarscribe-backup-\d{4}-\d{2}-\d{2}\.json$/.test(name)) names.push(name);
      names.sort();
      for (const old of names.slice(0, Math.max(0, names.length - 7))) await this.folder.removeEntry(old).catch(() => undefined);
    } catch {
      // the main backup already worked; a missing dated copy is not an error
    }
  }

  async stopFolder(): Promise<void> {
    this.folder = null;
    this.folderOk = false;
    await idbPut(FOLDER, null).catch(() => undefined);
  }
}

export const ssStore = new SolarscribeStore();
