/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { strFromU8, strToU8, unzipSync, zipSync, Zippable } from 'fflate';
import { Notebook, SolarscribeState } from '../types/solarscribe';
import { cleanBook } from './storage';

/** The .solarscribe file: a ZIP with manifest.json, notebook.json (or library.json) and assets/ for pictures and PDF pages. */
export const SOLARSCRIBE_EXT = '.solarscribe';
export const SOLARSCRIBE_MIME = 'application/vnd.solarscribe+zip';
export const SCHEMA_VERSION = 1;
const MAX_UNPACKED = 400 * 1024 * 1024; // refuse files that would unpack to more than this
const MAX_FILES = 5000;

declare const __APP_VERSION__: string;
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

export interface Manifest {
  format: 'solarscribe-notebook' | 'solarscribe-library';
  schemaVersion: number;
  appVersion: string;
  title: string;
  createdAt: number;
  pageCount: number;
}

const EXT_FOR: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' };
const MIME_FOR: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif' };
const DATA_URL = /^data:([a-z0-9.+/-]+);base64,/i;

function dataUrlToBytes(u: string): { mime: string; bytes: Uint8Array } | null {
  const m = DATA_URL.exec(u);
  if (!m) return null;
  const bin = atob(u.slice(m[0].length));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { mime: m[1].toLowerCase(), bytes };
}

function bytesToDataUrl(mime: string, bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(s)}`;
}

/** Move every embedded picture out of the JSON into assets/, so files are not inflated by Base64. */
function externalise(books: Notebook[], files: Zippable): unknown[] {
  const seen = new Map<string, string>();
  const take = (u: unknown): unknown => {
    if (typeof u !== 'string') return u;
    const hit = seen.get(u);
    if (hit) return hit;
    const parsed = dataUrlToBytes(u);
    if (!parsed) return u;
    const name = `${seen.size + 1}.${EXT_FOR[parsed.mime] || 'bin'}`;
    files[`assets/${name}`] = [parsed.bytes, { level: 0 }]; // pictures are already compressed
    const ref = `asset:${name}`;
    seen.set(u, ref);
    return ref;
  };
  return books.map((b) => {
    const j = JSON.parse(JSON.stringify(b)) as Notebook;
    for (const p of j.pages) {
      if (p.pdfImage) p.pdfImage = take(p.pdfImage) as string;
      if (p.bg?.image) p.bg.image = take(p.bg.image) as string;
      for (const it of p.items) if (it.t === 'img') it.src = take(it.src) as string;
    }
    return j;
  });
}

export function packSolarscribe(books: Notebook[], opts: { library?: boolean; cur?: string; title?: string } = {}): Uint8Array {
  const files: Zippable = {};
  const list = externalise(books, files);
  const library = !!opts.library;
  const manifest: Manifest = {
    format: library ? 'solarscribe-library' : 'solarscribe-notebook',
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    title: opts.title || (books.length === 1 ? books[0].name || 'Untitled' : `${books.length} notebooks`),
    createdAt: Date.now(),
    pageCount: books.reduce((n, b) => n + b.pages.length, 0),
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  if (library) files['library.json'] = strToU8(JSON.stringify({ books: list, cur: opts.cur }));
  else files['notebook.json'] = strToU8(JSON.stringify(list[0]));
  return zipSync(files, { level: 6 });
}

export class SolarscribeFileError extends Error {}

export interface Unpacked {
  books: Notebook[];
  cur?: string;
  title: string;
  /** Present for .solarscribe files; legacy JSON backups have none. */
  manifest?: Manifest;
}

function restoreAssets(node: unknown, assets: Record<string, Uint8Array>): void {
  const fix = (u: unknown): unknown => {
    if (typeof u !== 'string' || !u.startsWith('asset:')) return u;
    const name = u.slice(6);
    const bytes = assets[name];
    if (!bytes) return '';
    return bytesToDataUrl(MIME_FOR[name.split('.').pop() || ''] || 'application/octet-stream', bytes);
  };
  const b = node as { pages?: { pdfImage?: string | null; bg?: { image?: string }; items?: { t: string; src?: string }[] }[] };
  for (const p of b.pages || []) {
    if (p.pdfImage) p.pdfImage = fix(p.pdfImage) as string;
    if (p.bg?.image) p.bg.image = fix(p.bg.image) as string;
    for (const it of p.items || []) if (it.t === 'img' && it.src) it.src = fix(it.src) as string;
  }
}

const isZip = (b: Uint8Array) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b;

/** Reads a .solarscribe file, or an older .json backup. */
export function unpackSolarscribe(bytes: Uint8Array): Unpacked {
  if (!isZip(bytes)) return unpackLegacyJson(bytes);
  let entries: Record<string, Uint8Array>;
  let total = 0;
  let count = 0;
  try {
    entries = unzipSync(bytes, {
      filter: (f) => {
        total += f.originalSize;
        if (++count > MAX_FILES || total > MAX_UNPACKED) throw new SolarscribeFileError('This file is too large to open safely.');
        return true;
      },
    });
  } catch (e) {
    if (e instanceof SolarscribeFileError) throw e;
    throw new SolarscribeFileError('This file is damaged or is not a Solarscribe notebook.');
  }
  const mf = entries['manifest.json'];
  if (!mf) throw new SolarscribeFileError('This is not a Solarscribe notebook (no manifest).');
  let manifest: Manifest;
  try {
    manifest = JSON.parse(strFromU8(mf)) as Manifest;
  } catch {
    throw new SolarscribeFileError('The notebook manifest is damaged.');
  }
  if (manifest.format !== 'solarscribe-notebook' && manifest.format !== 'solarscribe-library') {
    throw new SolarscribeFileError('This is not a Solarscribe notebook.');
  }
  if (!(manifest.schemaVersion >= 1) || manifest.schemaVersion > SCHEMA_VERSION) {
    throw new SolarscribeFileError('This notebook was made by a newer version of Solarscribe. Update the app to open it.');
  }
  const assets: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(entries)) if (k.startsWith('assets/')) assets[k.slice(7)] = v;
  const main = entries[manifest.format === 'solarscribe-library' ? 'library.json' : 'notebook.json'];
  if (!main) throw new SolarscribeFileError('The notebook data is missing from this file.');
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(main));
  } catch {
    throw new SolarscribeFileError('The notebook data is damaged.');
  }
  const rawBooks = manifest.format === 'solarscribe-library' ? (raw as { books?: unknown[] }).books || [] : [raw];
  rawBooks.forEach((b) => restoreAssets(b, assets));
  const books = rawBooks.map((b) => cleanBook(b)).filter((b): b is Notebook => !!b);
  if (!books.length) throw new SolarscribeFileError('No notebooks were found in this file.');
  return { books, cur: (raw as { cur?: string }).cur, title: manifest.title, manifest };
}

function unpackLegacyJson(bytes: Uint8Array): Unpacked {
  try {
    const j = JSON.parse(strFromU8(bytes));
    const d = (j && (j.data || j)) as Partial<SolarscribeState>;
    if (!d || !Array.isArray(d.books)) throw new Error('shape');
    const books = d.books.map((b) => cleanBook(b)).filter((b): b is Notebook => !!b);
    if (!books.length) throw new Error('empty');
    return { books, cur: d.cur, title: books.length === 1 ? books[0].name : `${books.length} notebooks` };
  } catch {
    throw new SolarscribeFileError('This is not a Solarscribe notebook or backup.');
  }
}
