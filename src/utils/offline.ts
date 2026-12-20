/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { StrokeItem } from '../types/solarscribe';

/** Self-hosted on-device tools (Tesseract reader, PDF.js). Used when the network recogniser is unavailable. */
const OFFKEY = 'solarscribe-offline-ready';
/** '2' = tools plus BOTH language packs (older builds stored '1' with only the browser language). */
const OFFVER = '2';
export type RecogLang = 'en' | 'ar' | 'mix';
const abs = (u: string) => new URL(u, location.href).href;

type TessWorker = {
  recognize: (img: Blob) => Promise<{ data: { text: string } }>;
  setParameters: (p: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};
let worker: TessWorker | null = null;
let workerLang = '';

function loadJs(src: string): Promise<void> {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => no(new Error('script unavailable: ' + src));
    document.head.append(s);
  });
}

async function tessWorker(LG: RecogLang): Promise<TessWorker> {
  const w = window as unknown as { Tesseract?: { createWorker: (l: string, n: number, o: object) => Promise<TessWorker> } };
  if (!w.Tesseract) await loadJs(abs('vendor/tesseract/tesseract.min.js'));
  const lang = LG === 'ar' ? 'ara' : LG === 'mix' ? 'ara+eng' : 'eng';
  if (worker && workerLang === lang) return worker;
  if (worker) await worker.terminate().catch(() => null);
  worker = await w.Tesseract!.createWorker(lang, 1, {
    workerPath: abs('vendor/tesseract/worker.min.js'),
    corePath: abs('vendor/tesseract'),
    langPath: abs('vendor/tesseract/lang'),
  });
  workerLang = lang;
  return worker;
}

async function recognizeBlob(b: Blob, singleLine: boolean, LG: RecogLang): Promise<string> {
  const w = await tessWorker(LG);
  await w.setParameters({ tessedit_pageseg_mode: singleLine ? '7' : '6', preserve_interword_spaces: '1' }).catch(() => null);
  return ((await w.recognize(b)).data.text || '').trim();
}

/** Renders one line of strokes to a black-on-white image and reads it on the device. */
export async function recognizeLocalLine(line: StrokeItem[], box: [number, number, number, number], LG: RecogLang = 'en'): Promise<string> {
  const h = Math.max(box[3] - box[1], 12);
  const pad = Math.max(6, h * 0.18);
  const W = box[2] - box[0] + pad * 2;
  const H = h + pad * 2;
  const s = Math.min(3, 640 / Math.max(W, H));
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.ceil(W * s));
  c.height = Math.max(8, Math.ceil(H * s));
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, (pad - box[0]) * s, (pad - box[1]) * s);
  g.strokeStyle = '#000';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const it of line) {
    g.lineWidth = Math.max(3, (it as { s?: number }).s || 3);
    g.beginPath();
    it.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    if (it.p.length === 1) g.lineTo(it.p[0][0] + 0.1, it.p[0][1]);
    g.stroke();
  }
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  if (!blob) return '';
  return recognizeBlob(blob, true, LG);
}

const goodNet = () => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string; effectiveType?: string } }).connection;
  return navigator.onLine && !(c && (c.saveData || c.type === 'cellular' || /^(slow-2g|2g|3g)$/.test(c.effectiveType || '')));
};
export const offlineReady = () => {
  try {
    return localStorage.getItem(OFFKEY) === OFFVER;
  } catch {
    return false;
  }
};

let warming: Promise<boolean> | null = null;
/** Downloads the self-hosted tools into the service-worker cache so they work with no internet. */
export function warmOffline(msg?: (t: string) => void): Promise<boolean> {
  if (warming) return warming;
  warming = (async () => {
    if (!navigator.onLine) {
      msg?.('Connect to the internet once to download the offline tools');
      return false;
    }
    if (!('serviceWorker' in navigator) || !(await navigator.serviceWorker.ready.catch(() => null))) {
      msg?.('Offline use needs the installed app or a normal browser tab (service worker unavailable)');
      return false;
    }
    msg?.('Downloading offline tools…');
    let failed = 0;
    let done = 0;
    const get = async (u: string) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const r = await fetch(u);
          if (!r.ok) throw new Error(String(r.status));
          await r.arrayBuffer();
          done++;
          msg?.(`Downloading offline tools (${done}/${urls.length})…`);
          return;
        } catch {
          if (attempt === 1) failed++;
        }
      }
    };
    const urls = ['vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js', 'vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js',
      'vendor/tesseract/tesseract-core-lstm.wasm.js', 'vendor/tesseract/tesseract-core-simd-lstm.wasm.js',
      'vendor/tesseract/lang/eng.traineddata.gz', 'vendor/tesseract/lang/ara.traineddata.gz'];
    for (let i = 0; i < urls.length; i += 3) await Promise.all(urls.slice(i, i + 3).map(get));
    if (failed) {
      msg?.('Some offline tools could not be downloaded. Check your connection and try again');
      return false;
    }
    try {
      localStorage.setItem(OFFKEY, OFFVER);
    } catch {
      /* ignore */
    }
    msg?.('Offline tools ready: handwriting to text (English and Arabic) and PDF import now work without internet');
    return true;
  })()
    .catch(() => {
      msg?.('Could not finish downloading offline tools');
      return false;
    })
    .finally(() => {
      warming = null;
    });
  return warming;
}

export function autoWarmOffline() {
  const go = () => {
    if (!offlineReady() && goodNet()) (window.requestIdleCallback || setTimeout)(() => void warmOffline(), { timeout: 20000 } as never);
  };
  setTimeout(go, 6000);
  window.addEventListener('online', () => setTimeout(go, 2000));
}
