/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/**
 * Christmas skin for the Solar themes (light and dark). It is a separate, opt-in theme: it is
 * never on until the user switches it on (Themes menu > Christmas, or Command palette >
 * "Christmas theme"). It can only be on from 1 December until the end of 7 January (local
 * time) and switches itself off at midnight on 8 January, even if the app stays open.
 * When on it adds a green accent, falling snow, twinkling string lights, the Christmas icon and
 * favicon, and festive mouse cursors (the cursors live in index.css, keyed on data-xmas).
 * Turning it off puts every one of these back to the normal look. Nothing here touches notes.
 * Stored choice: localStorage['ss-xmas'] = 'on' | 'off' (anything else counts as off).
 */
import { useSyncExternalStore } from 'react';

const KEY = 'ss-xmas';
const EVT = 'ss-xmas-change';

/** 1 Dec through 7 Jan inclusive, local time. */
export function inChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth();
  const day = d.getDate();
  return (m === 11 && day >= 1) || (m === 0 && day <= 7);
}

/** Opt-in: only an explicit 'on' counts. Missing, 'off' or unreadable storage means off. */
export function enabledByUser(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

export const christmasActive = (): boolean => inChristmasSeason() && enabledByUser();
const isOn = (): boolean => typeof document !== 'undefined' && document.documentElement.dataset.xmas === '1';

export function useXmas(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVT, cb);
      return () => window.removeEventListener(EVT, cb);
    },
    isOn,
    () => false
  );
}

let stopSnow: (() => void) | null = null;
let lightsEl: HTMLElement | null = null;
let lightsResize: (() => void) | null = null;

/** Icon <link> tags removed while the Christmas ones are in, kept so they can be put back as they were. */
let stashedIcons: HTMLLinkElement[] = [];
let xmasIconLinks: HTMLLinkElement[] = [];

/**
 * Browsers only re-read a tab icon reliably when its <link> element is added or removed, not when
 * href is edited. So on we swap the whole elements, and off we put the original elements back.
 */
function swapIcons(on: boolean): void {
  const head = document.head;
  if (on) {
    if (xmasIconLinks.length) return;
    stashedIcons = Array.from(
      head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
    );
    const fav = document.createElement('link');
    fav.rel = 'icon';
    fav.type = 'image/png';
    fav.setAttribute('sizes', '32x32');
    fav.href = './icons/favicon-xmas-32.png';
    const touch = document.createElement('link');
    touch.rel = 'apple-touch-icon';
    touch.href = './apple-touch-icon-xmas.png';
    xmasIconLinks = [fav, touch];
    stashedIcons.forEach((l) => l.remove());
    head.append(fav, touch);
  } else {
    xmasIconLinks.forEach((l) => l.remove());
    xmasIconLinks = [];
    stashedIcons.forEach((l) => head.append(l));
    stashedIcons = [];
  }
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    if (on) {
      if (!m.dataset.orig) m.dataset.orig = m.content;
      m.content = (m.getAttribute('media') || '').includes('dark') ? '#0b1a13' : '#e8f3ea';
    } else if (m.dataset.orig) {
      m.content = m.dataset.orig;
      delete m.dataset.orig;
    }
  });
}

/** Light snowfall. Cheap on purpose: few flakes, ~30 fps, paused when hidden or while drawing. */
function startSnow(): () => void {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (reduce || conn?.saveData) return () => undefined;

  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.id = 'ss-snow';
  cv.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;opacity:1;transition:opacity .35s ease';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  if (!g) {
    cv.remove();
    return () => undefined;
  }
  let w = 0;
  let h = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  type Flake = { x: number; y: number; r: number; v: number; s: number; p: number };
  let flakes: Flake[] = [];
  const spawn = (initial: boolean): Flake => ({
    x: Math.random() * w,
    y: initial ? Math.random() * h : -8,
    r: 1 + Math.random() * 2.4,
    v: 18 + Math.random() * 34,
    s: 8 + Math.random() * 16,
    p: Math.random() * Math.PI * 2,
  });
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(24, Math.min(70, Math.round((w * h) / 22000)));
    while (flakes.length < n) flakes.push(spawn(true));
    flakes.length = Math.min(flakes.length, n);
  };
  resize();
  window.addEventListener('resize', resize);

  let raf = 0;
  let last = 0;
  let color = 'rgba(255,255,255,0.9)';
  let colorAt = 0;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (t - colorAt > 1000) {
      colorAt = t;
      const dark = /dark/.test(document.documentElement.dataset.theme || '');
      color = dark ? 'rgba(255,255,255,0.88)' : 'rgba(150,190,225,0.85)';
    }
    g.clearRect(0, 0, w, h);
    g.fillStyle = color;
    g.beginPath();
    for (const f of flakes) {
      f.y += f.v * dt;
      f.p += dt * 0.9;
      f.x += Math.sin(f.p) * f.s * dt;
      if (f.y > h + 6) Object.assign(f, spawn(false), { x: Math.random() * w });
      g.moveTo(f.x + f.r, f.y);
      g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
    g.fill();
  };
  const run = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const halt = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVis = () => (document.hidden ? halt() : run());
  // Fade the snow out while a pen or finger is on the page so it never distracts from drawing.
  let fadeTimer = 0;
  const onDown = (e: PointerEvent) => {
    const el = e.target as HTMLElement | null;
    if (el?.tagName === 'CANVAS' && el.id !== 'ss-snow') {
      window.clearTimeout(fadeTimer);
      cv.style.opacity = '0';
    }
  };
  const onUp = () => {
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(() => (cv.style.opacity = '1'), 900);
  };
  document.addEventListener('visibilitychange', onVis);
  document.addEventListener('pointerdown', onDown, { passive: true, capture: true });
  document.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('pointercancel', onUp, { passive: true });
  run();

  return () => {
    halt();
    window.clearTimeout(fadeTimer);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    cv.remove();
  };
}

const BULBS = ['#ff4d4d', '#ffd84a', '#4dd6ff', '#7dff9a', '#ff9bd0'];

function buildLights(): void {
  if (!lightsEl) return;
  const w = window.innerWidth;
  const seg = 150;
  const n = Math.max(2, Math.ceil(w / seg));
  const segW = w / n;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', '34');
  let d = 'M0 3';
  for (let i = 0; i < n; i++) d += ` Q${(i + 0.5) * segW} 22 ${(i + 1) * segW} 3`;
  const wire = document.createElementNS(NS, 'path');
  wire.setAttribute('d', d);
  wire.setAttribute('fill', 'none');
  wire.setAttribute('stroke', 'rgba(20,60,40,.7)');
  wire.setAttribute('stroke-width', '1.6');
  svg.appendChild(wire);
  let k = 0;
  for (let i = 0; i < n; i++) {
    for (const t of [0.2, 0.5, 0.8]) {
      const x0 = i * segW;
      const x = x0 + t * segW;
      const y = 2 * (1 - t) * t * 22 + 3 * ((1 - t) * (1 - t) + t * t);
      const c = BULBS[k % BULBS.length];
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'ss-bulb');
      g.style.animationDelay = `${((k * 0.37) % 2.2).toFixed(2)}s`;
      const glow = document.createElementNS(NS, 'circle');
      glow.setAttribute('cx', String(x));
      glow.setAttribute('cy', String(y + 8));
      glow.setAttribute('r', '8');
      glow.setAttribute('fill', c);
      glow.setAttribute('opacity', '0.28');
      const bulb = document.createElementNS(NS, 'ellipse');
      bulb.setAttribute('cx', String(x));
      bulb.setAttribute('cy', String(y + 7));
      bulb.setAttribute('rx', '3');
      bulb.setAttribute('ry', '4.4');
      bulb.setAttribute('fill', c);
      const cap = document.createElementNS(NS, 'rect');
      cap.setAttribute('x', String(x - 1.8));
      cap.setAttribute('y', String(y));
      cap.setAttribute('width', '3.6');
      cap.setAttribute('height', '3');
      cap.setAttribute('rx', '1');
      cap.setAttribute('fill', 'rgba(20,60,40,.85)');
      g.append(glow, bulb, cap);
      svg.appendChild(g);
      k++;
    }
  }
  lightsEl.replaceChildren(svg);
}

function startLights(): void {
  lightsEl = document.createElement('div');
  lightsEl.id = 'ss-lights';
  lightsEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lightsEl);
  buildLights();
  let t = 0;
  lightsResize = () => {
    window.clearTimeout(t);
    t = window.setTimeout(buildLights, 150);
  };
  window.addEventListener('resize', lightsResize);
}

function apply(on: boolean): void {
  if (on === isOn()) return;
  if (on) {
    document.documentElement.dataset.xmas = '1';
    swapIcons(true);
    startLights();
    stopSnow = startSnow();
  } else {
    delete document.documentElement.dataset.xmas;
    swapIcons(false);
    stopSnow?.();
    stopSnow = null;
    if (lightsResize) window.removeEventListener('resize', lightsResize);
    lightsResize = null;
    lightsEl?.remove();
    lightsEl = null;
  }
  window.dispatchEvent(new Event(EVT));
}

/** Switch the theme on or off and remember the choice. Returns null when it is not Christmas time. */
export function setChristmas(on: boolean): boolean | null {
  if (!inChristmasSeason()) return null;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // ignore
  }
  apply(on);
  return on;
}

/** Command palette switch. Returns null when it is not Christmas time. */
export function toggleChristmas(): boolean | null {
  return setChristmas(!isOn());
}

/** Call once at startup. Keeps itself correct across midnight, including 8 January 00:00. */
export function startChristmas(): void {
  const sync = () => apply(christmasActive());
  sync();
  document.addEventListener('visibilitychange', () => !document.hidden && sync());
  const schedule = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    window.setTimeout(() => {
      sync();
      schedule();
    }, Math.max(1000, next.getTime() - now.getTime()));
  };
  schedule();
}
