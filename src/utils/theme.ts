/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { FontKey, Notebook, PageBackground, PatternKind, ShapeKind, TextItem, ToolId } from '../types/solarscribe';

export type AppTheme = 'light' | 'dark' | 'solar' | 'solar-dark';

export function isDarkAppTheme(theme: AppTheme): boolean {
  return theme === 'dark' || theme === 'solar-dark';
}

export function canUseSolarAppearance(bg: PageBackground | null | undefined): boolean {
  const color = bg?.c || 'auto';
  const normalizedColor = color.toLowerCase();
  const isWhiteBlackPair =
    normalizedColor === '#ffffff' ||
    (normalizedColor === '#000000' && bg?.alt?.toLowerCase() === '#ffffff');
  return !bg?.custom && (color === 'auto' || isWhiteBlackPair);
}

export function canUseSolarDarkAppearance(bg: PageBackground | null | undefined): boolean {
  return !bg?.custom && (bg?.c || 'auto') === 'auto';
}

export function appAccent(theme: AppTheme): string {
  const xmas = typeof document !== 'undefined' && document.documentElement.dataset.xmas === '1';
  if (xmas) return isDarkAppTheme(theme) ? '#2e9e5f' : '#1a7f4b';
  return isDarkAppTheme(theme) ? '#c34f22' : '#b95000';
}

export const UI_FONT =
  '"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif';

export const FD: Record<FontKey, string> = {
  sans: UI_FONT,
  inter: 'Inter,' + UI_FONT,
  serif: 'Lora,Georgia,serif',
  disp: '"Playfair Display",Georgia,serif',
  mono: '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace',
  round: 'Nunito,ui-rounded,system-ui,sans-serif',
  hand: 'Caveat,"Bradley Hand","Segoe Print",cursive',
  indie: '"Indie Flower","Bradley Hand","Segoe Print",cursive',
  reenie: '"Reenie Beanie","Bradley Hand",cursive',
  kalam: 'Kalam,"Bradley Hand",cursive',
  apple: '"Homemade Apple","Snell Roundhand",cursive',
  patrick: '"Patrick Hand","Bradley Hand",cursive',
  covered: '"Covered By Your Grace","Bradley Hand",cursive',
  shadows: '"Shadows Into Light","Bradley Hand",cursive',
  nanum: '"Nanum Pen Script","Bradley Hand",cursive',
  mark: '"Permanent Marker","Marker Felt",cursive',
  ar: 'Cairo,"Segoe UI",system-ui,sans-serif',
};

export const FDL: [FontKey, string][] = [
  ['sans', 'Sans'],
  ['inter', 'Inter'],
  ['serif', 'Serif'],
  ['disp', 'Display'],
  ['mono', 'Mono'],
  ['round', 'Rounded'],
  ['hand', 'Caveat'],
  ['indie', 'Indie Flower'],
  ['reenie', 'Reenie Beanie'],
  ['kalam', 'Kalam'],
  ['apple', 'Homemade Apple'],
  ['patrick', 'Patrick Hand'],
  ['covered', 'Covered By Your Grace'],
  ['shadows', 'Shadows Into Light'],
  ['nanum', 'Nanum Pen'],
  ['mark', 'Marker'],
  ['ar', 'Arabic (Cairo)'],
];

export const HANDWRITING_FONTS: FontKey[] = [
  'indie',
  'hand',
  'reenie',
  'kalam',
  'apple',
  'patrick',
  'covered',
  'shadows',
  'nanum',
];

export const COLS = [
  'ink',
  '#ff5f4b',
  '#ff982e',
  '#ffe45c',
  '#3ed26b',
  '#2f7bff',
  '#553be8',
  '#d93a9e',
] as const;
export const SIZES = [2, 4, 8] as const;

export const TOOLS: [ToolId, string][] = [
  ['sel', 'Select (1 / V)'],
  ['hand', 'Hand (2 / G)'],
  ['pen', 'Pen (3 / P)'],
  ['hl', 'Highlighter (4 / H)'],
  ['er', 'Eraser (5 / E)'],
  ['tx', 'Text (6 / T)'],
  ['shape', 'Shapes (7 / S)'],
  ['laser', 'Laser pointer (8)'],
];

export const SHAPES: [ShapeKind, string][] = [
  ['rect', 'Rectangle'],
  ['round', 'Rounded rectangle'],
  ['ellipse', 'Ellipse'],
  ['tri', 'Triangle'],
  ['dia', 'Diamond'],
  ['hex', 'Hexagon'],
  ['star', 'Star'],
  ['line', 'Line'],
  ['arrow', 'Arrow'],
  ['darrow', 'Double arrow'],
  ['rtri', 'Right triangle'],
  ['pent', 'Pentagon'],
  ['hept', 'Heptagon'],
  ['oct', 'Octagon'],
  ['para', 'Parallelogram'],
  ['trap', 'Trapezium'],
  ['rtrap', 'Right trapezium'],
  ['kite', 'Kite'],
  ['cross', 'Cross'],
  ['semi', 'Semicircle'],
];

export const PATS: [PatternKind, string][] = [
  ['none', 'Blank'],
  ['dots', 'Dots'],
  ['grid', 'Grid'],
  ['ruled', 'Ruled'],
  ['cross', 'Cross'],
  ['graph', 'Graph'],
  ['music', 'Music'],
  ['iso', 'Isometric'],
];

export const SPACINGS: [number, string][] = [
  [20, 'Small'],
  [28, 'Medium'],
  [40, 'Large'],
];

export const PRE: [string, string, string, string][] = [
  ['auto', 'Auto', '#ffffff', '#1c1c1e'],
  ['#ffffff', 'White / Black', '#ffffff', '#000000'],
  ['#fbf7ee', 'Paper / Slate', '#fbf7ee', '#2c2f36'],
  ['#f5ecd7', 'Sand / Charcoal', '#f5ecd7', '#2e2e2e'],
  ['#e8f5ee', 'Mint / Forest', '#e8f5ee', '#14261c'],
  ['#e6f0fb', 'Sky / Midnight', '#e6f0fb', '#0f1b2d'],
  ['#fbe9ee', 'Blush / Plum', '#fbe9ee', '#2a1620'],
  ['#efeafb', 'Lavender / Indigo', '#efeafb', '#1d1838'],
];

const OPP: [string, string][] = [
  ['#f5ecd7', '#2e2e2e'],
  ['#ffffff', '#000000'],
  ['#fbf7ee', '#2c2f36'],
  ['#e8f5ee', '#14261c'],
  ['#e6f0fb', '#0f1b2d'],
  ['#fbe9ee', '#2a1620'],
  ['#efeafb', '#1d1838'],
];

export const OPPM: Record<string, string> = {};
OPP.forEach(([a, b]) => {
  OPPM[a] = b;
  OPPM[b] = a;
});

export function lum(c: string): number {
  const n = parseInt(c.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export function tint(c: string, toDark: boolean): string {
  const n = parseInt(c.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let hh = 0;
  if (d) {
    hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60;
  }
  const s = Math.min(0.3, mx ? d / (1 - Math.abs(mx + mn - 1) || 1) : 0);
  const l = toDark ? 0.17 : 0.93;
  const a = s * Math.min(l, 1 - l);
  const f = (k: number) => {
    const q = (k + hh / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1))));
  };
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function flipBgs(books: Notebook[], toDark: boolean): void {
  books.forEach((b) => {
    const pages = b.pages && b.pages.length ? b.pages : [b];
    pages.forEach((pg) => {
      const o = pg.bg;
      if (!o || o.c === 'auto' || !/^#[0-9a-f]{6}$/i.test(o.c)) return;
      if (lum(o.c) < 0.5 === toDark) return;
      const prev = o.c;
      o.c = OPPM[prev] || (o.alt && lum(o.alt) < 0.5 === toDark ? o.alt : tint(prev, toDark));
      o.alt = prev;
    });
  });
}

export function isShapeTool(t: string): t is ShapeKind {
  return SHAPES.some((s) => s[0] === t);
}

export function darkBg(bg: PageBackground | null | undefined, systemDark: boolean): boolean {
  const c = bg?.c || 'auto';
  if (c === 'auto' || !/^#[0-9a-f]{6}$/i.test(c)) return systemDark;
  return lum(c) < 0.5;
}

export function fontCSS(i: Pick<TextItem, 'italic' | 'bold' | 'z' | 'f'>): string {
  return `${i.italic ? 'italic ' : ''}${i.bold ? '700 ' : '400 '}${i.z}px ${FD[i.f || 'sans']}`;
}

export function resolveInkColor(c: string, inkHex: string): string {
  return c === 'ink' ? inkHex : c;
}

export function applyCanvasThemeVars(bgColor: string, isDark: boolean): void {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  if (bgColor === 'auto' || !/^#[0-9a-f]{6}$/i.test(bgColor)) {
    ['--bg', '--cv', '--gl'].forEach((v) => s.removeProperty(v));
    return;
  }
  s.setProperty('--cv', bgColor);
  s.setProperty(
    '--bg',
    isDark
      ? `color-mix(in srgb,${bgColor} 55%,#000)`
      : `color-mix(in srgb,${bgColor} 91%,#000)`
  );
  s.setProperty(
    '--gl',
    isDark
      ? `color-mix(in srgb,color-mix(in srgb,${bgColor} 82%,#fff) 86%,transparent)`
      : `color-mix(in srgb,color-mix(in srgb,${bgColor} 70%,#fff) 88%,transparent)`
  );
}

export function getPlatformShortcuts() {
  const pl =
    (typeof navigator !== 'undefined' &&
      ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
        navigator.platform ||
        navigator.userAgent)) ||
    '';
  const isMac = /mac|iphone|ipad|ipod/i.test(pl);
  const zm = isMac ? '⌘' : 'Ctrl';
  const kk = (k: string, sh = false) => (isMac ? (sh ? '⇧' : '') + '⌘' + k : 'Ctrl+' + (sh ? 'Shift+' : '') + k);
  const isMod = (e: { metaKey: boolean; ctrlKey: boolean }) => (isMac ? e.metaKey : e.ctrlKey);
  return { isMac, zm, kk, isMod };
}
