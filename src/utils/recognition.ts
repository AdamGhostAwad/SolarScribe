/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { CanvasItem, NotebookPage, StrokeItem } from '../types/solarscribe';
import { groupLines, ubb } from './geometry';
import { uid } from './storage';
import { recognizeLocalLine, RecogLang } from './offline';

/** Resolves the saved language choice ('auto' follows the browser language, as before). */
export function resolveRecogLang(rl: string | undefined): RecogLang {
  if (rl === 'ar' || rl === 'en') return rl;
  return typeof navigator !== 'undefined' && /^ar/i.test(navigator.language) ? 'ar' : 'en';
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

async function recognizeOnline(st: StrokeItem[], allItems: CanvasItem[], LG: RecogLang): Promise<string> {
  const out: string[] = [];
  for (const ln of groupLines(st, allItems)) {
    // Each line gets its own 9 s allowance, so a long note does not time out as a whole.
    const ac = new AbortController();
    const to = setTimeout(() => ac.abort(), 9000);
    try {
      const u = ubb(ln);
      let t = 0;
      const strokes = ln.map((i) => {
        const X: number[] = [];
        const Y: number[] = [];
        const T: number[] = [];
        i.p.forEach((q) => {
          X.push(Math.round(q[0] - u[0]));
          Y.push(Math.round(q[1] - u[1]));
          T.push(t);
          t += 12;
        });
        t += 150;
        return [X, Y, T];
      });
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
              ink: strokes,
              language: LG,
            },
          ],
        }),
      });
      if (!r.ok) throw new Error(`online ${r.status}`);
      const j = await r.json();
      if (j[0] !== 'SUCCESS') throw new Error('online failed');
      out.push((((j[1][0] || [])[1] || [])[0] as string) || '');
    } finally {
      clearTimeout(to);
    }
  }
  return out.join('\n').trim();
}

async function recognizeNative(st: StrokeItem[], allItems: CanvasItem[], LG: RecogLang): Promise<string> {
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
