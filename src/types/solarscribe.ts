/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
export type ToolId =
  | 'sel'
  | 'hand'
  | 'pen'
  | 'hl'
  | 'er'
  | 'tx'
  | 'shape'
  | 'laser';

export type ShapeKind =
  | 'rect'
  | 'round'
  | 'ellipse'
  | 'tri'
  | 'dia'
  | 'hex'
  | 'star'
  | 'line'
  | 'arrow'
  | 'darrow'
  | 'rtri'
  | 'pent'
  | 'hept'
  | 'oct'
  | 'para'
  | 'trap'
  | 'rtrap'
  | 'kite'
  | 'cross'
  | 'semi'
  | 'poly';

export type ActiveTool = ToolId | ShapeKind;

export type PatternKind = 'none' | 'dots' | 'grid' | 'ruled' | 'cross' | 'graph' | 'music' | 'iso';

/** Pen styles: smooth ink, pencil, marker. Strokes without one use the classic look. */
export type BrushKind = 'fn' | 'pc' | 'mk';

export type FontKey =
  | 'sans'
  | 'inter'
  | 'serif'
  | 'disp'
  | 'mono'
  | 'round'
  | 'hand'
  | 'indie'
  | 'reenie'
  | 'kalam'
  | 'apple'
  | 'patrick'
  | 'covered'
  | 'shadows'
  | 'nanum'
  | 'mark'
  | 'ar';

export type EraseMask = [number, number, number, number, number]; // [x1, y1, x2, y2, radius]

export type StrokePoint = [number, number, number]; // [x, y, pressure]

export interface StrokeItem {
  t: 's';
  p: StrokePoint[];
  c: string;
  w: number;
  hl?: boolean | number;
  b?: BrushKind;
  gid?: string;
  raw?: [number, number];
}

export interface ShapeItem {
  t: 'h';
  k: ShapeKind | string;
  x: number;
  y: number;
  x2: number;
  y2: number;
  c: string;
  w: number;
  fx?: boolean;
  fy?: boolean;
  pn?: [number, number][];
  gid?: string;
}

export interface TextItem {
  t: 't';
  x: number;
  y: number;
  s: string;
  c: string;
  z: number;
  f?: FontKey;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  hide?: number | boolean;
  er?: EraseMask[];
  gid?: string;
}

export interface ImageItem {
  t: 'img';
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  alt?: string;
  er?: EraseMask[];
  gid?: string;
}

export type CanvasItem = StrokeItem | ShapeItem | TextItem | ImageItem;

export interface ViewState {
  x: number;
  y: number;
  z: number;
}

export interface PageBackground {
  c: string;
  p: PatternKind;
  s?: number;
  alt?: string;
  custom?: boolean;
  image?: string;
  imageOpacity?: number;
}

export interface NotebookPage {
  id: string;
  name: string;
  items: CanvasItem[];
  view: ViewState;
  bg: PageBackground | null;
  pdfImage: string | null;
}

export interface NotebookTime {
  total: number;
  cur: number;
  prev: number;
  visits: number;
  /** 2 = `cur` is really this visit only. Missing = old data where `cur` just repeated `total`. */
  v?: number;
}

export interface Notebook {
  id: string;
  name: string;
  pages: NotebookPage[];
  activePage: number;
  items: CanvasItem[];
  view: ViewState;
  bg?: PageBackground | null;
  time?: NotebookTime;
  /** Set while the notebook sits in Recently deleted. */
  deletedAt?: number;
  /** Pinned notebooks come first in the library (time pinned). */
  pin?: number;
}

export interface SolarscribeState {
  books: Notebook[];
  cur: string;
  /** Notebooks deleted in the last 30 days, newest first. */
  trash?: Notebook[];
}

export interface FavoritePen {
  t: 'pen' | 'hl';
  c: string;
  s: number;
}

export interface Prefs {
  sm: number; // smoothing 0..1
  fav: (FavoritePen | null)[];
  eh: number; // highlighter only eraser (0|1)
  em: number; // touched part (1) vs whole item (0)
  es: number; // eraser size
  pv: number; // prefs version
  as: number; // auto-shape
  sc: number; // scribble to erase
  ac: number; // auto-convert handwriting to text
  af: FontKey; // converted-text font
  tg: number; // two-finger tap = undo, three-finger tap = redo (0|1)
  br: string; // pen style: 'ink' classic | 'fn' smooth ink | 'pc' pencil | 'mk' marker
  pm: number; // palm rejection: ignore touches while a pen is near (0|1)
  lc: string; // laser pointer colour
  ll: string; // ink speed: 'auto' | 'on' (low latency always) | 'off' (compatible canvas)
  lt: number; // laser pointer fade time in seconds (2 to 8)
  rm: number; // handwriting recognition: 1 = may use Google online recognition, 0 = on-device only
  rl: string; // recognition language: 'mix' (Arabic + English together) | 'en' | 'ar'
}

export interface CommandEntry {
  label: string;
  shortcut: string;
  run: () => void;
}
