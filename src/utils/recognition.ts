/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { CanvasItem, NotebookPage, StrokeItem } from '../types/solarscribe';
import { groupLines, ubb } from './geometry';
import { uid } from './storage';
import { recognizeLocalLine, RecogLang } from './offline';

/** Saved choice -> engine language. 'mix' (default) reads Arabic and English together. */
export function resolveRecogLang(rl: string | undefined): RecogLang {
  return rl === 'ar' || rl === 'en' ? rl : 'mix';
}

export interface RecogOptions {
  /** false = on-device only: nothing is ever sent to Google. */
  online: boolean;
  lang: RecogLang;
}
const PDFJS_LOCAL = './vendor/pdfjs/pdf.min.js';
const PDFJS_LOCAL_WORKER = './vendor/pdfjs/pdf.worker.min.js';
const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load script: ' + src));
    document.head.appendChild(s);
  });
}

const AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_RE = /[A-Za-z]/;
const HAMZA_RE = /[\u0621\u0622\u0623\u0624\u0625\u0626]/;

function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}

/**
 * 0..1 confidence that a candidate list is a real reading of the ink. Google gives no scores, so this
 * uses two signals: the text is made of one script and ordinary characters, and the top candidates
 * agree with each other (a model reading ink in the wrong script returns scattered candidates).
 * The weights are untuned guesses, so the language picker keeps English-only and Arabic-only modes.
 */
/** Rough "could this be English?" check: words need vowels in a normal proportion and no runs of one letter. */
function latinPlausible(s: string): number {
  const words = s.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  if (!words.length) return 1;
  const good = words.filter((w) => {
    const l = w.replace(/[^A-Za-z]/g, '');
    if (l.length <= 1) return true; // a lone letter says too little to judge
    const v = (l.match(/[aeiouyAEIOUY]/g) || []).length / l.length;
    return v >= 0.2 && v <= 0.75 && !/(.)\1{2,}/.test(l) && !/[^aeiouyAEIOUY]{5,}/.test(l);
  }).length;
  return good / words.length;
}

export function scoreCandidates(c: string[]): number {
  const top = (c[0] || '').trim();
  if (!top) return 0;
  const chars = [...top.replace(/\s+/g, '')];
  const ok = chars.filter((ch) => /[\p{L}\p{N}]/u.test(ch) || /[.,!?;:'"()\-\u060C\u061B\u061F]/.test(ch)).length / chars.length;
  const ar = chars.filter((ch) => AR_RE.test(ch)).length;
  const la = chars.filter((ch) => LATIN_RE.test(ch)).length;
  const pure = ar + la ? Math.max(ar, la) / (ar + la) : 1;
  const others = c.slice(1, 5).filter(Boolean);
  const agree = others.length ? others.reduce((n, o) => n + 1 - lev(top, o) / Math.max(top.length, o.length, 1), 0) / others.length : 0.5;
  // Arabic candidate lists differ by dots (ب ت ث), so agreement is a mild signal only.
  const lat = la > ar ? latinPlausible(top) : 1;
  return ok * (0.5 + 0.5 * pure) * (0.7 + 0.3 * agree) * lat;
}

/** Dots are written as 1 to 3 touches, which the service can discard as noise: give each a tiny real stroke. */
function toInk(ln: StrokeItem[], u: number[]): number[][][] {
  let t = 0;
  return ln.map((i) => {
    let pts = i.p.map((q) => [q[0], q[1]]);
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (pts.length < 4 && ext < 4) {
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
      pts = [[cx - 1.5, cy - 1.5], [cx - 0.5, cy - 0.5], [cx + 0.5, cy + 0.5], [cx + 1.5, cy + 1.5]];
    }
    const X: number[] = [];
    const Y: number[] = [];
    const T: number[] = [];
    pts.forEach((q) => {
      X.push(Math.round(q[0] - u[0]));
      Y.push(Math.round(q[1] - u[1]));
      T.push(t);
      t += 12;
    });
    t += 150;
    return [X, Y, T];
  });
}

/** Alef written with a hamza above (أ) comes back as two letters, "ء ا". Hamza before alef is not a real Arabic spelling, so join them. */
export function joinHamzaAlef(s: string): string {
  return s.replace(/\u0621\s?\u0627/g, '\u0623');
}

async function googleCandidates(ln: StrokeItem[], LG: 'en' | 'ar'): Promise<string[]> {
  // Each request gets its own 9 s allowance, so a long note does not time out as a whole.
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 9000);
  try {
    const u = ubb(ln);
    const r = await fetch(`https://inputtools.google.com/request?itc=${LG}-t-i0-handwrit&app=solarscribe`, {
      method: 'POST',
      signal: ac.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        options: 'enable_pre_space',
        requests: [
          {
            writing_guide: {
              writing_area_width: Math.ceil(u[2] - u[0]) + 20,
              writing_area_height: Math.ceil(u[3] - u[1]) + 20,
            },
            ink: toInk(ln, u),
            language: LG,
          },
        ],
      }),
    });
    if (!r.ok) throw new Error(`online ${r.status}`);
    const j = await r.json();
    if (j[0] !== 'SUCCESS') throw new Error('online failed');
    const cands = (((j[1][0] || [])[1] || []) as string[]).filter((x) => typeof x === 'string');
    return LG === 'ar' ? cands.map(joinHamzaAlef) : cands;
  } finally {
    clearTimeout(to);
  }
}

/** Best of Arabic and English for one piece of ink. */
async function bestOfBoth(ln: StrokeItem[]): Promise<{ text: string; score: number }> {
  const [ar, en] = await Promise.all([googleCandidates(ln, 'ar').catch(() => [] as string[]), googleCandidates(ln, 'en').catch(() => [] as string[])]);
  if (!ar.length && !en.length) throw new Error('online failed');
  // A lone ء or آ looks like an English "S" to the English reader. If it gives a single short letter
  // and the Arabic reader offers a hamza or madda form, believe the Arabic reader.
  const enTop = (en[0] || '').trim();
  const hamza = ar.slice(0, 5).find((c) => c.trim().length <= 2 && HAMZA_RE.test(c));
  if (hamza && enTop.length <= 2) return { text: hamza.trim(), score: 1 };
  const sa = scoreCandidates(ar);
  const se = scoreCandidates(en);
  recogDebug.lines.push({ strokes: ln.length, ar: ar.slice(0, 6), en: en.slice(0, 6), scoreAr: +sa.toFixed(2), scoreEn: +se.toFixed(2), chosen: '' });
  // A near tie goes to the browser's language.
  const preferAr = typeof navigator !== 'undefined' && /^ar/i.test(navigator.language);
  const useAr = Math.abs(sa - se) < 0.03 ? preferAr : sa > se;
  const picked = useAr ? { text: ar[0] || '', score: sa } : { text: en[0] || '', score: se };
  recogDebug.lines[recogDebug.lines.length - 1].chosen = `${useAr ? 'ar' : 'en'}: ${picked.text}`;
  return picked;
}

/** Words of a line, found by horizontal gaps; marks sit inside their letters' span so they stay with them. */
export function splitWords(ln: StrokeItem[], allItems: CanvasItem[]): StrokeItem[][] {
  const h = Math.max(ubb(ln)[3] - ubb(ln)[1], 10);
  const gap = Math.max(8, h * 0.35);
  const sorted = ln.map((i) => ({ i, q: ubb([i]) })).sort((a, b) => a.q[0] - b.q[0]);
  const words: { s: StrokeItem[]; x1: number }[] = [];
  for (const { i, q } of sorted) {
    const w = words[words.length - 1];
    if (w && q[0] <= w.x1 + gap) {
      w.s.push(i);
      w.x1 = Math.max(w.x1, q[2]);
    } else words.push({ s: [i], x1: q[2] });
  }
  const first = (w: StrokeItem[]) => Math.min(...w.map((i) => allItems.indexOf(i)));
  // Writing order is reading order for both scripts, so the result displays correctly (bidi).
  return words.map((w) => w.s).sort((a, b) => first(a) - first(b));
}

const CONFIDENT = 0.6;

/** The raw readings of the latest conversion, for the "Copy recognition details" command. */
export const recogDebug: { mode: string; lines: { strokes: number; ar: string[]; en: string[]; scoreAr: number; scoreEn: number; chosen: string }[] } = { mode: '', lines: [] };

async function recognizeLineOnline(ln: StrokeItem[], allItems: CanvasItem[], LG: RecogLang): Promise<string> {
  if (LG !== 'mix') return (await googleCandidates(ln, LG))[0] || '';
  const whole = await bestOfBoth(ln);
  if (whole.score >= CONFIDENT) return whole.text;
  const words = splitWords(ln, allItems);
  if (words.length < 2) return whole.text;
  const parts: string[] = [];
  for (let k = 0; k < words.length; k += 4) {
    const batch = await Promise.all(words.slice(k, k + 4).map((w) => bestOfBoth(w).catch(() => ({ text: '', score: 0 }))));
    parts.push(...batch.map((b) => b.text));
  }
  const joined = parts.filter(Boolean).join(' ');
  return joined || whole.text;
}

async function recognizeOnline(st: StrokeItem[], allItems: CanvasItem[], LG: RecogLang): Promise<string> {
  recogDebug.mode = LG;
  recogDebug.lines = [];
  const out: string[] = [];
  for (const ln of groupLines(st, allItems)) out.push(await recognizeLineOnline(ln, allItems, LG));
  return out.join('\n').trim();
}

async function recognizeNative(st: StrokeItem[], allItems: CanvasItem[], LG: RecogLang): Promise<string> {
  // The browser API reads one language at a time, so mixed writing goes to the on-device Tesseract reader.
  if (LG === 'mix') throw new Error('Native recognizer is single-language');
  const nav = navigator as Navigator & {
    queryHandwritingRecognizerSupport?: (opts: { languages: string[] }) => Promise<{ languages?: boolean } | null>;
    createHandwritingRecognizer?: (opts: { languages: string[] }) => Promise<{
      startDrawing: (opts: { recognitionType: string; inputType: string }) => {
        addStroke: (stroke: unknown) => void;
        getPrediction: () => Promise<{ text: string }[]>;
        clear: () => void;
      };
      finish: () => void;
    }>;
  };
  const StrokeCtor = (window as unknown as { HandwritingStroke?: new () => { addPoint: (p: { x: number; y: number; t: number }) => void } }).HandwritingStroke;
  if (!nav.createHandwritingRecognizer || !nav.queryHandwritingRecognizerSupport || !StrokeCtor) {
    throw new Error('Native handwriting API unavailable');
  }
  const sup = await nav.queryHandwritingRecognizerSupport({ languages: [LG] });
  if (!sup || !sup.languages) throw new Error('Language unsupported');
  const rec = await nav.createHandwritingRecognizer({ languages: [LG] });
  try {
    const out: string[] = [];
    for (const ln of groupLines(st, allItems)) {
      const d = rec.startDrawing({ recognitionType: 'text', inputType: 'mouse' });
      let t = 0;
      for (const i of ln) {
        const s = new StrokeCtor();
        i.p.forEach((q) => {
          s.addPoint({ x: q[0], y: q[1], t });
          t += 12;
        });
        d.addStroke(s);
        t += 150;
      }
      const r = await d.getPrediction();
      out.push((r && r[0] && r[0].text) || '');
      d.clear();
    }
    return out.join('\n').trim();
  } finally {
    rec.finish();
  }
}

export async function recognizeHandwriting(st: StrokeItem[], allItems: CanvasItem[], opts: RecogOptions): Promise<string> {
  const { online: allowOnline, lang } = opts;
  if (allowOnline && navigator.onLine) {
    try {
      const online = await recognizeOnline(st, allItems, lang);
      if (online) return online;
    } catch {
      // fall through to native
    }
  }
  try {
    const nat = await recognizeNative(st, allItems, lang);
    if (nat) return nat;
  } catch {
    // ignore
  }
  try {
    const out: string[] = [];
    for (const ln of groupLines(st, allItems)) out.push(await recognizeLocalLine(ln as StrokeItem[], ubb(ln) as [number, number, number, number], lang));
    const local = out.join('\n').trim();
    if (local) return local;
  } catch {
    // ignore
  }
  throw new Error(
    allowOnline && navigator.onLine
      ? 'Could not recognize handwriting from these strokes. You can edit the text below directly.'
      : 'On-device recognition could not read these strokes. Download the offline tools in Settings, or allow online recognition.'
  );
}

type PdfjsLib = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (opts: { data: ArrayBuffer }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => {
          promise: Promise<void>;
        };
      }>;
    }>;
  };
};

/** Pages above this are skipped: every page is stored as a picture, and a huge book would fill the device. */
export const MAX_PDF_PAGES = 120;

export async function importPdfFile(
  file: File,
  viewportWidth: number,
  onProgress: (msg: string) => void
): Promise<{ pages: NotebookPage[]; total: number }> {
  const getPdfjs = () => (window as unknown as { pdfjsLib?: PdfjsLib }).pdfjsLib;
  let pdfjs = getPdfjs();
  if (!pdfjs) {
    let worker = new URL(PDFJS_LOCAL_WORKER, location.href).href;
    try {
      await loadScript(PDFJS_LOCAL);
    } catch {
      await loadScript(PDFJS_URL);
      worker = PDFJS_WORKER;
    }
    pdfjs = getPdfjs();
    if (pdfjs) {
      pdfjs.GlobalWorkerOptions.workerSrc = worker;
    }
  }
  if (!pdfjs) throw new Error('PDF viewer could not be loaded.');
  const bytes = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const pages: NotebookPage[] = [];
  const total = doc.numPages;
  const take = Math.min(total, MAX_PDF_PAGES);
  for (let n = 1; n <= take; n++) {
    onProgress(`Importing PDF page ${n} of ${take}${total > take ? ` (of ${total})` : ''}…`);
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(1.35, 1200 / Math.max(base.width, base.height));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    const pdfCtx = canvas.getContext('2d')!;
    pdfCtx.fillStyle = '#fff';
    pdfCtx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: pdfCtx, viewport: vp }).promise;
    const bg = canvas.toDataURL('image/webp', 0.92);
    pages.push({
      id: uid(),
      name: `Page ${n}`,
      items: [],
      view: {
        x: Math.max(30, (viewportWidth - 816) / 2),
        y: 70,
        z: Math.min(1, viewportWidth / 900),
      },
      bg: { c: 'auto', p: 'none' },
      pdfImage: bg,
    });
  }
  try {
    await (doc as { destroy?: () => Promise<void> }).destroy?.();
  } catch {
    // ignore
  }
  return { pages, total };
}
