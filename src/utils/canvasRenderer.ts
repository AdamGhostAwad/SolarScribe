/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { getStroke } from 'perfect-freehand';
import { lowLatencyCanvas } from './safeMode';
import {
  CanvasItem,
  Notebook,
  NotebookPage,
  PageBackground,
  ShapeItem,
  StrokeItem,
  StrokePoint,
  TextItem,
  ToolId,
} from '../types/solarscribe';
import { bb, PTS, ubb } from './geometry';
import { darkBg, fontCSS, resolveInkColor } from './theme';

const imageCache: Record<string, HTMLImageElement> = Object.create(null);
const backgroundCache: Record<string, HTMLImageElement> = Object.create(null);
let maskCanvas: HTMLCanvasElement | null = null;

/** Width of a PDF / image sheet in canvas units. Its height follows the picture's own shape. */
const SHEET_W = 816;
const SHEET_H = 1056;

/** Height of the sheet for an imported page, so A4, landscape and photo pages are not stretched. */
export function sheetHeightFor(naturalW: number, naturalH: number): number {
  if (!(naturalW > 0) || !(naturalH > 0)) return SHEET_H;
  return Math.max(120, Math.min(SHEET_W * 6, (SHEET_W * naturalH) / naturalW));
}

/** Sheet height for a page whose picture is already loaded, else the Letter default. */
export function pdfSheetHeight(bookId: string, pg: NotebookPage): number {
  const im = imageCache[`pdf:${bookId}:${pg.id}`];
  return im && im.complete && im.naturalWidth ? sheetHeightFor(im.naturalWidth, im.naturalHeight) : SHEET_H;
}

function getMaskCanvas(): HTMLCanvasElement {
  if (!maskCanvas) maskCanvas = document.createElement('canvas');
  return maskCanvas;
}

export function drawItemRaw(
  x: CanvasRenderingContext2D,
  i: CanvasItem,
  inkHex: string,
  onAsyncLoad?: () => void
): void {
  if (i.t === 's') {
    const p = i.p;
    if (!p.length) return;
    if (i.b && !i.hl) {
      drawBrushStroke(x, i, inkHex);
      return;
    }
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = resolveInkColor(i.c, inkHex);
    if (i.hl) {
      x.globalAlpha = 0.35;
      x.lineWidth = i.w * 5;
      x.beginPath();
      x.moveTo(p[0][0], p[0][1]);
      for (let k = 1; k < p.length; k++) {
        const a = p[k - 1];
        const b = p[k];
        x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      x.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
      x.stroke();
      x.globalAlpha = 1;
      return;
    }
    if (p.length < 2) {
      x.fillStyle = resolveInkColor(i.c, inkHex);
      x.beginPath();
      x.arc(p[0][0], p[0][1], Math.max(1, i.w * 0.55), 0, Math.PI * 2);
      x.fill();
      return;
    }
    let lx = p[0][0];
    let ly = p[0][1];
    for (let k = 1; k < p.length; k++) {
      const a = p[k - 1];
      const b = p[k];
      const mx = k < p.length - 1 ? (a[0] + b[0]) / 2 : b[0];
      const my = k < p.length - 1 ? (a[1] + b[1]) / 2 : b[1];
      x.lineWidth = i.w * (0.4 + b[2] * 1.2);
      x.beginPath();
      x.moveTo(lx, ly);
      x.quadraticCurveTo(a[0], a[1], mx, my);
      x.stroke();
      lx = mx;
      ly = my;
    }
    return;
  }

  if (i.t === 't') {
    if (i.hide) return;
    x.fillStyle = resolveInkColor(i.c, inkHex);
    x.font = fontCSS(i);
    x.textBaseline = 'top';
    const lines = i.s.split('\n');
    lines.forEach((l, k) => {
      const yy = i.y + k * i.z * 1.3;
      // The first strong character decides the line's base direction, so Arabic lines order
      // punctuation and embedded Latin text correctly while English lines are untouched.
      x.direction = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(l.replace(/^[^\p{L}]*/u, '')[0] || '') ? 'rtl' : 'ltr';
      x.textAlign = 'left';
      x.fillText(l, i.x, yy);
      if (i.underline && l) {
        const w = x.measureText(l).width;
        x.fillRect(i.x, yy + i.z * 1.05, w, Math.max(1.2, i.z * 0.07));
      }
    });
    return;
  }

  if (i.t === 'img') {
    let im = imageCache[i.src];
    if (!im) {
      im = new Image();
      imageCache[i.src] = im;
      im.onload = () => onAsyncLoad?.();
      im.src = i.src;
    }
    if (im.complete && im.naturalWidth) {
      x.drawImage(im, i.x, i.y, i.w, i.h);
    } else {
      x.save();
      x.strokeStyle = 'rgba(128,128,128,.4)';
      x.lineWidth = 1.5;
      x.setLineDash([4, 4]);
      x.strokeRect(i.x, i.y, i.w, i.h);
      x.restore();
    }
    return;
  }

  // Shape
  const sh = i as ShapeItem;
  const b = bb(sh);
  const w = b[2] - b[0];
  const h = b[3] - b[1];
  x.strokeStyle = resolveInkColor(sh.c, inkHex);
  x.lineWidth = sh.w;
  x.lineCap = x.lineJoin = 'round';
  x.beginPath();
  if (sh.k === 'rect') {
    x.rect(b[0], b[1], w, h);
  } else if (sh.k === 'round') {
    const r = Math.min(24, w / 4, h / 4);
    if (typeof x.roundRect === 'function') {
      x.roundRect(b[0], b[1], w, h, r);
    } else {
      x.moveTo(b[0] + r, b[1]);
      x.arcTo(b[2], b[1], b[2], b[3], r);
      x.arcTo(b[2], b[3], b[0], b[3], r);
      x.arcTo(b[0], b[3], b[0], b[1], r);
      x.arcTo(b[0], b[1], b[2], b[1], r);
      x.closePath();
    }
  } else if (sh.k === 'ellipse') {
    x.ellipse((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, w / 2 || 1, h / 2 || 1, 0, 0, Math.PI * 2);
  } else if (sh.pn && sh.pn.length > 2) {
    sh.pn.forEach((q, k) => {
      const X = b[0] + q[0] * w;
      const Y = b[1] + q[1] * h;
      if (k) x.lineTo(X, Y);
      else x.moveTo(X, Y);
    });
    x.closePath();
  } else if (PTS[sh.k]) {
    let pp = PTS[sh.k](b);
    if (sh.fx || sh.fy) {
      pp = pp.map((q) => [sh.fx ? b[0] + b[2] - q[0] : q[0], sh.fy ? b[1] + b[3] - q[1] : q[1]]);
    }
    pp.forEach((p, k) => {
      if (k) x.lineTo(p[0], p[1]);
      else x.moveTo(p[0], p[1]);
    });
    x.closePath();
  } else {
    const a = Math.atan2(sh.y2 - sh.y, sh.x2 - sh.x);
    const L = 12 + sh.w * 2;
    x.moveTo(sh.x, sh.y);
    x.lineTo(sh.x2, sh.y2);
    if (sh.k !== 'line') {
      for (const s of [-0.5, 0.5]) {
        x.moveTo(sh.x2, sh.y2);
        x.lineTo(sh.x2 - L * Math.cos(a + s), sh.y2 - L * Math.sin(a + s));
        if (sh.k === 'darrow') {
          x.moveTo(sh.x, sh.y);
          x.lineTo(sh.x + L * Math.cos(a + s), sh.y + L * Math.sin(a + s));
        }
      }
    }
  }
  x.stroke();
}

export function drawItem(
  x: CanvasRenderingContext2D,
  i: CanvasItem,
  inkHex: string,
  onAsyncLoad?: () => void
): void {
  if ('er' in i && i.er && i.er.length && (i.t === 't' || i.t === 'img')) {
    const m = x.getTransform();
    const b = bb(i);
    const pad = 4;
    const ww = b[2] - b[0] + 2 * pad;
    const hh = b[3] - b[1] + 2 * pad;
    let sc = Math.hypot(m.a, m.b) || 1;
    sc = Math.min(sc, 2000 / Math.max(ww, hh, 1));
    const erc = getMaskCanvas();
    erc.width = Math.max(1, Math.ceil(ww * sc));
    erc.height = Math.max(1, Math.ceil(hh * sc));
    const g = erc.getContext('2d');
    if (g) {
      g.setTransform(sc, 0, 0, sc, -(b[0] - pad) * sc, -(b[1] - pad) * sc);
      drawItemRaw(g, i, inkHex, onAsyncLoad);
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.lineCap = g.lineJoin = 'round';
      for (const e of i.er) {
        g.lineWidth = e[4] * 2;
        g.beginPath();
        g.moveTo(e[0], e[1]);
        g.lineTo(e[2], e[3]);
        g.stroke();
      }
      g.restore();
      x.drawImage(erc, b[0] - pad, b[1] - pad, ww, hh);
      return;
    }
  }
  drawItemRaw(x, i, inkHex, onAsyncLoad);
}

// ---- Pen styles (smooth ink, pencil, marker): the outline follows pressure and speed.
interface BrushCfg { size: number; thin: number; smooth: number; stream: number; alpha: number; taper: boolean }
const BRUSHES: Record<string, BrushCfg> = {
  fn: { size: 1.7, thin: 0.55, smooth: 0.6, stream: 0.45, alpha: 1, taper: true },
  pc: { size: 1, thin: 0.75, smooth: 0.5, stream: 0.3, alpha: 0.78, taper: false },
  mk: { size: 2.6, thin: 0, smooth: 0.55, stream: 0.5, alpha: 0.92, taper: false },
};
const outlineCache = new WeakMap<object, { n: number; w: number; b: string; l: boolean; path: Path2D }>();
/** True while the stroke being drawn right now is rendered: its tip must stay steady, so it is not tapered or snapped. */
let drawingLive = false;

export function brushPath(i: StrokeItem): Path2D {
  const b = i.b || 'fn';
  const hit = outlineCache.get(i);
  const live = drawingLive;
  if (hit && hit.n === i.p.length && hit.w === i.w && hit.b === b && hit.l === live) return hit.path;
  const cfg = BRUSHES[b] || BRUSHES.fn;
  const pts = i.p;
  const size = Math.max(1, i.w * cfg.size);
  // Mouse and touch report a constant pressure, so the width follows the speed instead.
  const flat = pts.every((q) => q[2] === pts[0][2]);
  const o = getStroke(pts as unknown as number[][], {
    size,
    thinning: cfg.thin,
    smoothing: cfg.smooth,
    streamline: cfg.stream,
    simulatePressure: flat,
    // While the pen is down the tip follows the smoothed path and keeps a round end. Tapering the end and
    // snapping to the raw last point made the tip twitch with every small mouse step.
    last: !live,
    start: { taper: cfg.taper ? size * 1.5 : 0, cap: true },
    end: { taper: cfg.taper && !live ? size * 3 : 0, cap: true },
  });
  const path = new Path2D();
  if (o.length) {
    path.moveTo(o[0][0], o[0][1]);
    for (let k = 1; k < o.length; k++) {
      const a = o[k - 1];
      const c = o[k];
      path.quadraticCurveTo(a[0], a[1], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    }
    path.closePath();
  }
  outlineCache.set(i, { n: pts.length, w: i.w, b, l: live, path });
  return path;
}

function drawBrushStroke(x: CanvasRenderingContext2D, i: StrokeItem, inkHex: string): void {
  const cfg = BRUSHES[i.b || 'fn'] || BRUSHES.fn;
  x.fillStyle = resolveInkColor(i.c, inkHex);
  x.globalAlpha = cfg.alpha;
  x.fill(brushPath(i));
  x.globalAlpha = 1;
}

function drawSimpleStroke(x: CanvasRenderingContext2D, i: StrokeItem, px: number, inkHex: string): void {
  const p = i.p;
  const n = p.length;
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = resolveInkColor(i.c, inkHex);
  if (i.hl) {
    x.globalAlpha = 0.35;
    x.lineWidth = i.w * 5;
  } else {
    let sum = 0;
    let c = 0;
    const st = Math.max(1, (n / 40) | 0);
    for (let k = 0; k < n; k += st) {
      sum += p[k][2];
      c++;
    }
    x.lineWidth = Math.max(i.w * (0.4 + (sum / c) * 1.2), 0.7 * px);
  }
  const m = px * 1.5;
  let lx = p[0][0];
  let ly = p[0][1];
  x.beginPath();
  x.moveTo(lx, ly);
  for (let k = 1; k < n - 1; k++) {
    const q = p[k];
    if (Math.abs(q[0] - lx) < m && Math.abs(q[1] - ly) < m) continue;
    x.lineTo(q[0], q[1]);
    lx = q[0];
    ly = q[1];
  }
  const e = p[n - 1];
  x.lineTo(e[0], e[1]);
  x.stroke();
  if (i.hl) x.globalAlpha = 1;
}

export interface DrawSceneParams {
  canvas: HTMLCanvasElement;
  book: Notebook;
  page: NotebookPage;
  systemDark: boolean;
  accentColor: string;
  selectedItems: CanvasItem[];
  primarySelection: CanvasItem | null;
  eraserCursor: [number, number] | null;
  eraserRadius: number;
  marqueeRect: [number, number, number, number] | null;
  /** Points the browser expects the pen to reach next; drawn tentatively so ink keeps up with the pen. */
  livePred?: { item: StrokeItem; pts: StrokePoint[] } | null;
  /** The stroke that is still being drawn, if any. */
  liveItem?: object | null;
  activeTool: ToolId | string;
  onAsyncLoad: () => void;
}

export function drawScene({
  canvas,
  book,
  page,
  systemDark,
  accentColor,
  selectedItems,
  primarySelection,
  eraserCursor,
  eraserRadius,
  marqueeRect,
  livePred,
  liveItem,
  onAsyncLoad,
}: DrawSceneParams): void {
  // desynchronized: lets the browser paint ink straight to the screen for lower pen latency
  const x = canvas.getContext('2d', { desynchronized: lowLatencyCanvas() });
  if (!x) return;
  const d = window.devicePixelRatio || 1;
  const v = page.view;
  const w = canvas.width / d;
  const h = canvas.height / d;
  const bg: PageBackground = page.bg || { c: 'auto', p: 'dots' };
  const isDarkCanvas = darkBg(bg, systemDark);
  const inkHex = isDarkCanvas ? '#f5f5f7' : '#1d1d1f';

  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, w, h);

  // Background photo
  if (bg.image) {
    let im = backgroundCache[bg.image];
    if (!im) {
      im = new Image();
      backgroundCache[bg.image] = im;
      im.onload = onAsyncLoad;
      im.src = bg.image;
    }
    if (im.complete && im.naturalWidth) {
      x.save();
      x.globalAlpha = bg.imageOpacity == null ? 0.28 : bg.imageOpacity;
      const scale = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * scale;
      const dh = im.naturalHeight * scale;
      x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      x.restore();
    }
  }

  // Pattern grid/dots
  let st = (bg.s || 28) * v.z;
  while (st < 14) st *= 4;
  const pt = bg.p || 'dots';
  const lc = isDarkCanvas ? '255,255,255' : '0,0,0';
  x.fillStyle = `rgba(${lc},.17)`;
  x.strokeStyle = `rgba(${lc},.11)`;
  x.lineWidth = 1;
  const ox = ((v.x % st) + st) % st;
  const oy = ((v.y % st) + st) % st;
  const drawLines = (sx: number, sy: number, step: number, color: string) => {
    x.strokeStyle = color;
    x.beginPath();
    if (pt !== 'ruled') {
      for (let a = sx; a < w; a += step) {
        x.moveTo(Math.round(a) + 0.5, 0);
        x.lineTo(Math.round(a) + 0.5, h);
      }
    }
    for (let b = sy; b < h; b += step) {
      x.moveTo(0, Math.round(b) + 0.5);
      x.lineTo(w, Math.round(b) + 0.5);
    }
    x.stroke();
  };

  if (pt === 'dots') {
    for (let a = ox; a < w; a += st) {
      for (let b = oy; b < h; b += st) {
        x.fillRect(a - 0.75, b - 0.75, 1.5, 1.5);
      }
    }
  } else if (pt === 'cross') {
    x.strokeStyle = `rgba(${lc},.22)`;
    x.beginPath();
    for (let a = ox; a < w; a += st) {
      for (let b = oy; b < h; b += st) {
        x.moveTo(a - 3, b);
        x.lineTo(a + 3, b);
        x.moveTo(a, b - 3);
        x.lineTo(a, b + 3);
      }
    }
    x.stroke();
  } else if (pt === 'grid' || pt === 'ruled') {
    drawLines(ox, oy, st, `rgba(${lc},.10)`);
  } else if (pt === 'music') {
    // Staves: groups of five lines with room between them for notes and lyrics
    const g = st * 0.32;
    const pitch = st * 3.2;
    const o2 = ((v.y % pitch) + pitch) % pitch;
    x.strokeStyle = `rgba(${lc},.24)`;
    x.beginPath();
    for (let y0 = o2 - pitch; y0 < h; y0 += pitch) {
      for (let k = 0; k < 5; k++) {
        const yy = Math.round(y0 + k * g) + 0.5;
        x.moveTo(0, yy);
        x.lineTo(w, yy);
      }
    }
    x.stroke();
  } else if (pt === 'iso') {
    // Isometric dot lattice: every other row is shifted by half a step
    const rowH = st * 0.866;
    for (let r = Math.floor(-v.y / rowH) - 1; ; r++) {
      const y = v.y + r * rowH;
      if (y > h) break;
      if (y < -2) continue;
      const sx = ((((v.x + ((r & 1) ? st / 2 : 0)) % st) + st) % st);
      for (let a = sx; a < w; a += st) x.fillRect(a - 0.75, y - 0.75, 1.5, 1.5);
    }
  } else if (pt === 'graph') {
    drawLines(ox, oy, st, `rgba(${lc},.07)`);
    const m5 = st * 5;
    drawLines(((v.x % m5) + m5) % m5, ((v.y % m5) + m5) % m5, m5, `rgba(${lc},.18)`);
  }

  // World transform
  x.setTransform(d * v.z, 0, 0, d * v.z, d * v.x, d * v.y);

  // PDF backdrop sheet
  if (page.pdfImage) {
    const key = `pdf:${book.id}:${page.id}`;
    let pi = imageCache[key];
    if (!pi) {
      pi = new Image();
      imageCache[key] = pi;
      pi.onload = onAsyncLoad;
      pi.src = page.pdfImage;
    }
    if (pi.complete && pi.naturalWidth) {
      x.save();
      x.shadowColor = 'rgba(0,0,0,.16)';
      x.shadowBlur = 16;
      x.shadowOffsetY = 3;
      const sh = sheetHeightFor(pi.naturalWidth, pi.naturalHeight);
      x.fillStyle = '#fff';
      x.fillRect(0, 0, SHEET_W, sh);
      x.shadowColor = 'transparent';
      x.globalAlpha = 1;
      x.drawImage(pi, 0, 0, SHEET_W, sh);
      x.restore();
    }
  }

  // Items
  const items = page.items || [];
  if (v.z >= 0.6) {
    items.forEach((it) => {
      drawingLive = !!liveItem && it === liveItem;
      drawItem(x, livePred && it === livePred.item ? { ...livePred.item, p: livePred.item.p.concat(livePred.pts) } : it, inkHex, onAsyncLoad);
      drawingLive = false;
    });
  } else {
    const x0 = -v.x / v.z;
    const y0 = -v.y / v.z;
    const x1 = (w - v.x) / v.z;
    const y1 = (h - v.y) / v.z;
    const px = 1 / v.z;
    for (const it of items) {
      const b = bb(it);
      if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
      if (it.t === 's' && it.p.length > 2 && !it.b) {
        drawSimpleStroke(x, it, px, inkHex);
      } else {
        drawItem(x, it, inkHex, onAsyncLoad);
      }
    }
  }

  // Selection outlines
  const chosen = selectedItems.length ? selectedItems : primarySelection ? [primarySelection] : [];
  if (chosen.length) {
    chosen.forEach((it) => {
      const b = bb(it);
      x.setLineDash([6 / v.z, 4 / v.z]);
      x.strokeStyle = accentColor;
      x.lineWidth = 1.5 / v.z;
      x.strokeRect(b[0] - 6, b[1] - 6, b[2] - b[0] + 12, b[3] - b[1] + 12);
      x.setLineDash([]);
    });
    if (primarySelection && primarySelection.t === 'img' && chosen.length === 1) {
      const b = bb(primarySelection);
      const hs = 7 / v.z;
      x.fillStyle = '#fff';
      x.strokeStyle = accentColor;
      x.lineWidth = 1.8 / v.z;
      x.fillRect(b[2] - hs, b[3] - hs, hs * 2, hs * 2);
      x.strokeRect(b[2] - hs, b[3] - hs, hs * 2, hs * 2);
    }
  }

  // Eraser ring
  if (eraserCursor) {
    x.setLineDash([]);
    x.beginPath();
    x.arc(eraserCursor[0], eraserCursor[1], eraserRadius, 0, Math.PI * 2);
    x.lineWidth = 1.3 / v.z;
    x.strokeStyle = isDarkCanvas ? 'rgba(255,255,255,.82)' : 'rgba(0,0,0,.65)';
    x.stroke();
  }

  // Marquee box
  if (marqueeRect) {
    const l = Math.min(marqueeRect[0], marqueeRect[2]);
    const t = Math.min(marqueeRect[1], marqueeRect[3]);
    const w0 = Math.abs(marqueeRect[2] - marqueeRect[0]);
    const h0 = Math.abs(marqueeRect[3] - marqueeRect[1]);
    x.setLineDash([5 / v.z, 3 / v.z]);
    x.strokeStyle = accentColor;
    x.save();
    x.globalAlpha = 0.12;
    x.fillStyle = accentColor;
    x.fillRect(l, t, w0, h0);
    x.restore();
    x.lineWidth = 1.4 / v.z;
    x.strokeRect(l, t, w0, h0);
    x.setLineDash([]);
  }
}

export function paintThumbnail(bookId: string, pg: NotebookPage, cv: HTMLCanvasElement, onRetry?: () => void): void {
  const c2 = cv.getContext('2d');
  if (!c2) return;
  const W = cv.width;
  const H = cv.height;
  c2.setTransform(1, 0, 0, 1, 0, 0);
  c2.fillStyle = '#fff';
  c2.fillRect(0, 0, W, H);
  const items = pg.items || [];
  if (pg.pdfImage) {
    const k = `pdf:${bookId}:${pg.id}`;
    let im = imageCache[k];
    if (!im) {
      im = new Image();
      imageCache[k] = im;
      im.onload = () => onRetry?.();
      im.src = pg.pdfImage;
    }
    const sh = im.complete && im.naturalWidth ? sheetHeightFor(im.naturalWidth, im.naturalHeight) : SHEET_H;
    const s = Math.min(W / SHEET_W, H / sh);
    const ox = (W - SHEET_W * s) / 2;
    if (im.complete && im.naturalWidth) c2.drawImage(im, ox, 0, SHEET_W * s, sh * s);
    c2.setTransform(s, 0, 0, s, ox, 0);
    items.forEach((it) => drawItem(c2, it, '#1d1d1f', onRetry));
  } else if (items.length) {
    const u = ubb(items);
    const pd = 24;
    const w = Math.max(10, u[2] - u[0] + pd * 2);
    const h = Math.max(10, u[3] - u[1] + pd * 2);
    const s = Math.min(W / w, H / h);
    c2.setTransform(s, 0, 0, s, (W - (u[2] - u[0]) * s) / 2 - u[0] * s, (H - (u[3] - u[1]) * s) / 2 - u[1] * s);
    items.forEach((it) => drawItem(c2, it, '#1d1d1f', onRetry));
  }
}

export async function renderPageForExport(pg: NotebookPage): Promise<HTMLCanvasElement> {
  const items = pg.items || [];
  if (pg.pdfImage) {
    const im = new Image();
    im.src = pg.pdfImage;
    await new Promise<void>((res, rej) => {
      if (im.complete && im.naturalWidth) return res();
      im.onload = () => res();
      im.onerror = () => rej(new Error('image load failed'));
    });
    const sh = sheetHeightFor(im.naturalWidth, im.naturalHeight);
    const c = document.createElement('canvas');
    c.width = SHEET_W;
    c.height = Math.round(sh);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, SHEET_W, sh);
    items.forEach((it) => drawItem(g, it, '#000000'));
    return c;
  }
  if (!items.length) {
    const c = document.createElement('canvas');
    c.width = 816;
    c.height = 1056;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  const u = ubb(items);
  const p = 40;
  const w = Math.max(100, u[2] - u[0] + 2 * p);
  const h = Math.max(100, u[3] - u[1] + 2 * p);
  const s = Math.min(3000 / Math.max(w, h), 2);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * s);
  c.height = Math.ceil(h * s);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, (p - u[0]) * s, (p - u[1]) * s);
  items.forEach((it) => drawItem(g, it, '#000000'));
  return c;
}

export function buildPdfBlob(canvases: HTMLCanvasElement[]): Blob {
  const en = new TextEncoder();
  const parts: Uint8Array[] = [];
  const off: number[] = [];
  let len = 0;
  const add = (d: string | Uint8Array) => {
    const b = typeof d === 'string' ? en.encode(d) : d;
    parts.push(b);
    len += b.length;
  };
  const ob = (n: number, s: string) => {
    off[n] = len;
    add(`${n} 0 obj\n${s}\nendobj\n`);
  };
  const ids = canvases.map((_, i) => ({ page: 3 + i * 3, img: 4 + i * 3, content: 5 + i * 3 }));
  add('%PDF-1.4\n');
  ob(1, '<</Type/Catalog/Pages 2 0 R>>');
  ob(2, `<</Type/Pages/Kids[${ids.map((o) => `${o.page} 0 R`).join(' ')}]/Count ${ids.length}>>`);
  for (let i = 0; i < canvases.length; i++) {
    const c = canvases[i];
    const o = ids[i];
    const j = Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), (k) => k.charCodeAt(0));
    const W = c.width;
    const H = c.height;
    const PW = +(W * 0.75).toFixed(2);
    const PH = +(H * 0.75).toFixed(2);
    ob(
      o.page,
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</I${i} ${o.img} 0 R>>>>/Contents ${o.content} 0 R>>`
    );
    off[o.img] = len;
    add(
      `${o.img} 0 obj\n<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`
    );
    add(j);
    add('\nendstream\nendobj\n');
    const cs = `q ${PW} 0 0 ${PH} 0 0 cm /I${i} Do Q`;
    ob(o.content, `<</Length ${cs.length}>>\nstream\n${cs}\nendstream`);
  }
  const x0 = len;
  const size = 2 + canvases.length * 3;
  add(`xref\n0 ${size + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= size; n++) {
    add(`${String(off[n]).padStart(10, '0')} 00000 n \n`);
  }
  add(`trailer\n<</Size ${size + 1}/Root 1 0 R>>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
