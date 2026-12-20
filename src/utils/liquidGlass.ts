/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/**
 * Liquid glass for the Solar themes.
 *
 * Real glass bends what is behind it. Each floating surface gets an SVG displacement filter,
 * built from a per-element refraction map (rounded-rect distance field, convex bezel profile),
 * and applied through backdrop-filter. Chromium is the only engine that can run an SVG filter as a
 * backdrop-filter today, so every other browser gets a solid surface with the same rim light
 * (data-glass="solid"). Nothing here blurs the background.
 *
 * Modes (data-glass on #app): "refract" | "solid" | "off".
 * Kill switch: localStorage['ss-glass'] = 'off'.
 */

import { safeGraphics } from './safeMode';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SELECTOR = '.ss-surface';
const MAP_MAX_SIDE = 360;
const CACHE_LIMIT = 48;

type Mode = 'refract' | 'solid' | 'off';

interface GlassEntry {
  id: string;
  filter: SVGFilterElement;
  ro: ResizeObserver;
  key: string;
}

const entries = new Map<HTMLElement, GlassEntry>();
const mapCache = new Map<string, string>();
let svgRoot: SVGSVGElement | null = null;
let appEl: HTMLElement | null = null;
let themeObserver: MutationObserver | null = null;
let treeObserver: MutationObserver | null = null;
let started = false;
let uid = 0;
let scanQueued = false;
let degraded = false;

export function canRefract(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const chromium = /(Chrome|Chromium|Edg)\//.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS)/.test(ua);
  return chromium && CSS.supports('backdrop-filter', 'url(#a)');
}

function wantsReducedTransparency(): boolean {
  return window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches ?? false;
}

function currentMode(): Mode {
  try {
    if (localStorage.getItem('ss-glass') === 'off') return 'off';
  } catch {
    // storage unavailable
  }
  if (!appEl?.dataset.theme?.startsWith('solar')) return 'off';
  if (degraded || safeGraphics() || wantsReducedTransparency() || !canRefract()) return 'solid';
  return 'refract';
}

function ensureSvgRoot(): SVGSVGElement {
  if (svgRoot && svgRoot.isConnected) return svgRoot;
  svgRoot = document.createElementNS(SVG_NS, 'svg');
  svgRoot.setAttribute('aria-hidden', 'true');
  svgRoot.setAttribute('width', '0');
  svgRoot.setAttribute('height', '0');
  svgRoot.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  svgRoot.appendChild(document.createElementNS(SVG_NS, 'defs'));
  document.body.appendChild(svgRoot);
  return svgRoot;
}

/** Signed-distance refraction map for a rounded rectangle. R/G hold the inward sampling offset. */
function buildMap(w: number, h: number, radius: number, bezel: number): string {
  const key = [w, h, radius, bezel].join('|');
  const hit = mapCache.get(key);
  if (hit) return hit;

  const k = Math.min(1, MAP_MAX_SIDE / Math.max(w, h));
  const sw = Math.max(2, Math.round(w * k));
  const sh = Math.max(2, Math.round(h * k));
  const r = Math.min(radius * k, Math.min(sw, sh) / 2);
  const bs = Math.max(1, bezel * k);
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(sw, sh);
  const data = img.data;
  const hw = sw / 2;
  const hh = sh / 2;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const qx = Math.abs(px) - (hw - r);
      const qy = Math.abs(py) - (hh - r);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const outside = Math.hypot(ox, oy);
      const sd = outside + Math.min(Math.max(qx, qy), 0) - r;
      const d = -sd;
      let dx = 0;
      let dy = 0;
      if (d >= 0 && d < bs) {
        let nx: number;
        let ny: number;
        if (qx > 0 && qy > 0 && outside > 0) {
          nx = -(ox / outside) * Math.sign(px);
          ny = -(oy / outside) * Math.sign(py);
        } else if (qx > qy) {
          nx = -Math.sign(px);
          ny = 0;
        } else {
          nx = 0;
          ny = -Math.sign(py);
        }
        const p = d / bs;
        const m = Math.pow(1 - p, 2.6);
        dx = nx * m;
        dy = ny * m;
      }
      const i = (y * sw + x) * 4;
      data[i] = Math.round(128 + 127 * dx);
      data[i + 1] = Math.round(128 + 127 * dy);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  mapCache.set(key, url);
  if (mapCache.size > CACHE_LIMIT) mapCache.delete(mapCache.keys().next().value as string);
  return url;
}

function geometry(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  // layout size, ignoring any transform currently animating the element
  const w = Math.round(el.offsetWidth || box.width);
  const h = Math.round(el.offsetHeight || box.height);
  const cs = getComputedStyle(el);
  const raw = parseFloat(cs.borderTopLeftRadius) || 0;
  const radius = Math.min(raw, Math.min(w, h) / 2);
  const bezel = Math.max(5, Math.min(radius || 12, Math.min(w, h) * 0.4, 22));
  return { w, h, radius, bezel };
}

function applyFilter(el: HTMLElement, entry: GlassEntry): void {
  const { w, h, radius, bezel } = geometry(el);
  if (w < 8 || h < 8) return;
  const key = [w, h, Math.round(radius), Math.round(bezel)].join('|');
  if (key === entry.key) return;
  entry.key = key;
  const href = buildMap(w, h, radius, bezel);
  if (!href) return;
  const f = entry.filter;
  f.setAttribute('width', String(w));
  f.setAttribute('height', String(h));
  const img = f.querySelector('feImage') as SVGElement;
  img.setAttribute('width', String(w));
  img.setAttribute('height', String(h));
  img.setAttribute('href', href);
  (f.querySelector('feDisplacementMap') as SVGElement).setAttribute('scale', String(Math.round(bezel * 2.3 * 10) / 10));
}

function attach(el: HTMLElement): void {
  if (entries.has(el)) return;
  const id = `ss-lg-${++uid}`;
  const f = document.createElementNS(SVG_NS, 'filter');
  f.setAttribute('id', id);
  f.setAttribute('filterUnits', 'userSpaceOnUse');
  f.setAttribute('primitiveUnits', 'userSpaceOnUse');
  f.setAttribute('x', '0');
  f.setAttribute('y', '0');
  f.setAttribute('color-interpolation-filters', 'sRGB');
  const img = document.createElementNS(SVG_NS, 'feImage');
  img.setAttribute('x', '0');
  img.setAttribute('y', '0');
  img.setAttribute('preserveAspectRatio', 'none');
  img.setAttribute('result', 'map');
  const disp = document.createElementNS(SVG_NS, 'feDisplacementMap');
  disp.setAttribute('in', 'SourceGraphic');
  disp.setAttribute('in2', 'map');
  disp.setAttribute('xChannelSelector', 'R');
  disp.setAttribute('yChannelSelector', 'G');
  f.append(img, disp);
  ensureSvgRoot().firstElementChild!.appendChild(f);

  let queued = false;
  const ro = new ResizeObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const entry = entries.get(el);
      if (entry) applyFilter(el, entry);
    });
  });
  const entry: GlassEntry = { id, filter: f, ro, key: '' };
  entries.set(el, entry);
  ro.observe(el);
  applyFilter(el, entry);
  el.style.setProperty('backdrop-filter', `url(#${id}) saturate(1.55) brightness(1.05)`);
  el.style.setProperty('-webkit-backdrop-filter', `url(#${id}) saturate(1.55) brightness(1.05)`);
}

function detach(el: HTMLElement): void {
  const entry = entries.get(el);
  if (!entry) return;
  entry.ro.disconnect();
  entry.filter.remove();
  entries.delete(el);
  el.style.removeProperty('backdrop-filter');
  el.style.removeProperty('-webkit-backdrop-filter');
}

function sweepDetached(): void {
  entries.forEach((_, el) => {
    if (!el.isConnected) detach(el);
  });
}

function sync(): void {
  scanQueued = false;
  if (!appEl) return;
  const mode = currentMode();
  appEl.dataset.glass = mode;
  const surfaces = Array.from(appEl.querySelectorAll<HTMLElement>(SELECTOR));
  surfaces.forEach((el) => {
    if (mode === 'off') {
      el.classList.remove('ss-glass');
      detach(el);
      return;
    }
    el.classList.add('ss-glass');
    if (mode === 'refract') attach(el);
    else detach(el);
  });
  sweepDetached();
}

function queueSync(): void {
  if (scanQueued) return;
  scanQueued = true;
  requestAnimationFrame(sync);
}

/** The glass follows the pointer: a soft highlight tracks the cursor across whichever surface it is over. */
function wirePointerLight(): void {
  let hovered: HTMLElement | null = null;
  let raf = 0;
  let last: PointerEvent | null = null;
  const paint = () => {
    raf = 0;
    if (!last) return;
    const target = (last.target as Element | null)?.closest?.('.ss-glass') as HTMLElement | null;
    if (hovered && hovered !== target) {
      hovered.style.removeProperty('--gx');
      hovered.style.removeProperty('--gy');
    }
    hovered = target;
    if (!target) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--gx', `${Math.round(last.clientX - r.left)}px`);
    target.style.setProperty('--gy', `${Math.round(last.clientY - r.top)}px`);
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || !appEl?.dataset.theme?.startsWith('solar')) return;
      last = e;
      if (!raf) raf = requestAnimationFrame(paint);
    },
    { passive: true }
  );
}

/**
 * Drawing must stay instant. While a stroke is in progress we watch frame times; if refraction
 * makes frames slow on this device, glass drops to the solid surface for the rest of the session.
 */
function wirePerformanceGovernor(): void {
  try {
    if (sessionStorage.getItem('ss-glass-degraded') === '1') degraded = true;
  } catch {
    // ignore
  }
  let raf = 0;
  let prev = 0;
  let frames: number[] = [];
  const tick = (t: number) => {
    if (prev) frames.push(t - prev);
    prev = t;
    if (frames.length >= 45) {
      const sorted = [...frames].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      frames = frames.slice(-20);
      if (median > 30 && appEl?.dataset.glass === 'refract') {
        degraded = true;
        try {
          sessionStorage.setItem('ss-glass-degraded', '1');
        } catch {
          // ignore
        }
        queueSync();
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (appEl?.dataset.glass !== 'refract') return;
      if ((e.target as Element | null)?.closest?.('.ss-surface')) return;
      frames = [];
      prev = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    },
    { passive: true, capture: true }
  );
  const stop = () => cancelAnimationFrame(raf);
  document.addEventListener('pointerup', stop, { passive: true });
  document.addEventListener('pointercancel', stop, { passive: true });
}

export function startLiquidGlass(): void {
  if (started) return;
  appEl = document.getElementById('app');
  if (!appEl) {
    requestAnimationFrame(startLiquidGlass);
    return;
  }
  started = true;
  themeObserver = new MutationObserver(queueSync);
  themeObserver.observe(appEl, { attributes: true, attributeFilter: ['data-theme'] });
  treeObserver = new MutationObserver((muts) => {
    if (!appEl?.dataset.theme?.startsWith('solar')) return;
    if (muts.some((m) => m.addedNodes.length || m.removedNodes.length)) queueSync();
  });
  treeObserver.observe(appEl, { childList: true, subtree: true });
  wirePointerLight();
  wirePerformanceGovernor();
  sync();
}
