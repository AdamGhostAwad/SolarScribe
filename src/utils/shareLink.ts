/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { Notebook } from '../types/solarscribe';
import { cleanBook } from './storage';

/** The same notebook as a link that opens the desktop app (solarscribe://open#data=...). */
export const appLinkFromShareLink = (link: string): string => link.replace(/^https:\/\/solarscribe\.vercel\.app\/?/, 'solarscribe://open');

/** Shared links point at the website, so they open in any browser. On Android, the app claims them too (App Links). */
export const SHARE_BASE = 'https://solarscribe.vercel.app/';
/** Longer links are unreliable in chat apps and browsers; fall back to sharing the file. */
export const MAX_LINK_CHARS = 30000;
const MAX_UNPACKED = 8 * 1024 * 1024;

export function hasEmbeddedPictures(b: Notebook): boolean {
  return b.pages.some((p) => !!p.pdfImage || !!p.bg?.image || p.items.some((i) => i.t === 'img'));
}

const b64url = (u: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s: string): Uint8Array => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};

async function run(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, cap = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > cap) {
      await reader.cancel();
      throw new Error('too large');
    }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Notebook JSON with coordinates rounded to 2 decimals, which is invisible on screen and much smaller. */
export function compactJson(b: Notebook): string {
  return JSON.stringify(b, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v));
}

/** A link that contains the whole notebook, or null when it has pictures or is too big for a link. */
export async function notebookToLink(b: Notebook): Promise<string | null> {
  if (hasEmbeddedPictures(b)) return null;
  const packed = await run(new TextEncoder().encode(compactJson(b)), new CompressionStream('deflate-raw'));
  const url = `${SHARE_BASE}#data=${b64url(packed)}`;
  return url.length <= MAX_LINK_CHARS ? url : null;
}

export function sharedDataFromHash(hash: string): string | null {
  const m = /^#?data=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1] : null;
}

/** Decodes a shared link into a notebook (never trusted: it goes through the same cleaning as any import). */
export async function linkToNotebook(data: string): Promise<Notebook> {
  const raw = await run(fromB64url(data), new DecompressionStream('deflate-raw'), MAX_UNPACKED);
  const book = cleanBook(JSON.parse(new TextDecoder().decode(raw)));
  if (!book) throw new Error('not a notebook');
  return book;
}
