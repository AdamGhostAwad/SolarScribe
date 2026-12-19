/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { SolarscribeState } from '../types/solarscribe';
import { BrushKind, CanvasItem, FontKey, Notebook, NotebookPage, PageBackground, ShapeItem, StrokeItem, StrokePoint, TextItem } from '../types/solarscribe';
import { initPages, mkNotebook, uid } from './storage';

// ---- colours used on the pages
const ACC = '#b95000';
const RED = '#ff453a';
const ORANGE = '#ff9f0a';
const YELLOW = '#ffd60a';
const GREEN = '#30d158';
const BLUE = '#0a84ff';
const PURPLE = '#5e5ce6';
const GREY = '#8e8e93';

type Pt = [number, number];

const dense = (pts: Pt[], step = 5): Pt[] => {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
};
const swell = (t: number) => 0.25 + 0.7 * Math.sin(Math.PI * t); // pressure that rises and falls, like a pen stroke

function pen(pts: Pt[], c = 'ink', w = 4, o: { b?: BrushKind; hl?: boolean; press?: (t: number) => number } = {}): StrokeItem {
  const d = dense(pts);
  const press = o.press || (() => 0.55);
  return {
    t: 's',
    c,
    w,
    ...(o.hl ? { hl: true } : {}),
    ...(o.b ? { b: o.b } : {}),
    p: d.map(([x, y], i) => [x, y, press(i / Math.max(1, d.length - 1))] as StrokePoint),
  };
}
const sine = (x0: number, y0: number, len: number, amp: number, cycles: number): Pt[] =>
  Array.from({ length: 60 }, (_, i) => [x0 + (len * i) / 59, y0 + Math.sin((i / 59) * cycles * 2 * Math.PI) * amp] as Pt);
const circle = (cx: number, cy: number, r: number, n = 40): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 2 * Math.PI) * r, cy + Math.sin((i / n) * 2 * Math.PI) * r] as Pt);
const tick = (x: number, y: number): Pt[] => [[x, y], [x + 7, y + 9], [x + 22, y - 10]];

const shape = (k: string, x: number, y: number, x2: number, y2: number, c = ACC, w = 3): ShapeItem => ({ t: 'h', k, x, y, x2, y2, c, w });
const text = (x: number, y: number, s: string, z = 20, o: Partial<TextItem> = {}): TextItem => ({ t: 't', x, y, s, c: 'ink', z, ...o });

/** Lays text out top to bottom so pages read like a document. */
class Sheet {
  items: CanvasItem[] = [];
  y = 0;
  constructor(readonly name: string, readonly bg: PageBackground | null = { c: 'auto', p: 'dots' }) {}
  h1(s: string, f?: FontKey, c = ACC) {
    this.items.push(text(0, this.y, s, 38, { bold: true, c, ...(f ? { f } : {}) }));
    this.y += 64;
    return this;
  }
  h2(s: string, c = 'ink') {
    this.y += 14;
    this.items.push(text(0, this.y, s, 25, { bold: true, c }));
    this.y += 42;
    return this;
  }
  p(s: string, z = 20, o: Partial<TextItem> = {}) {
    this.items.push(text(0, this.y, s, z, o));
    this.y += Math.ceil(s.split('\n').length * z * 1.42) + 12;
    return this;
  }
  gap(n: number) {
    this.y += n;
    return this;
  }
  add(...it: CanvasItem[]) {
    this.items.push(...it);
    return this;
  }
}

/** How far down a page's content reaches, so its first view can show all of it. */
function bottomOf(items: CanvasItem[]): number {
  let m = 0;
  for (const it of items) {
    if (it.t === 't') m = Math.max(m, it.y + it.s.split('\n').length * it.z * 1.42);
    else if (it.t === 'h') m = Math.max(m, it.y, it.y2);
    else if (it.t === 's') for (const p of it.p) m = Math.max(m, p[1]);
  }
  return m;
}

/** First view of a page: as large as is comfortable, but never so large that the toolbar covers the end. */
export function viewFor(width: number, height: number, contentH: number) {
  const desktop = width >= 1000;
  const top = desktop ? 44 : 76; // phones have a taller top bar
  const zw = (desktop ? width - 270 - 150 : width - 70) / (desktop ? 620 : 600); // phones keep clear of the page bar on the right
  const zh = (height - 170 - (top - 44)) / (contentH + 30);
  const z = Math.max(0.4, Math.min(1, zw, zh));
  return desktop ? { x: 80, y: top, z } : { x: 12, y: top, z };
}

function toBook(name: string, sheets: Sheet[], width: number, height: number): Notebook {
  const b = mkNotebook(name);
  b.pages = sheets.map(
    (s, i): NotebookPage => ({
      id: uid(),
      name: s.name || `Page ${i + 1}`,
      items: s.items,
      view: viewFor(width, height, bottomOf(s.items)),
      bg: s.bg,
      pdfImage: null,
    })
  );
  b.activePage = 0;
  initPages(b);
  return b;
}

export function createIntroNotebooks(zoomHint: string, cmdHint: string, width = 1280, height = 800): Notebook[] {
  // ================= THE TOUR =================
  const welcome = new Sheet('Welcome')
    .h1('Welcome to Solarscribe')
    .p('Handwriting-first notes on an infinite canvas.', 23)
    .p('• Write with a pen, your finger or a mouse\n• Notes stay on this device: no account, no cloud\n• Works offline, in the browser and as an app', 21)
    .h2('Getting around')
    .p(`• Pinch or ${zoomHint}-scroll to zoom\n• Drag with two fingers, or hold Space and drag, to pan\n• Press ${cmdHint} to run any command\n• Press L to open your Library\n• Use the arrows on the right to change page`, 21)
    .h2('Try it now')
    .p('Draw a circle or a line right here, then hold the pen still\nfor a moment: it snaps into a clean shape.', 21);
  const wy = welcome.y;
  welcome.add(pen(circle(90, wy + 90, 52).map(([x, y], i) => [x + Math.sin(i) * 3, y + Math.cos(i * 1.7) * 3] as Pt), 'ink', 4, { b: 'fn', press: swell }));
  welcome.add(shape('arrow', 170, wy + 90, 260, wy + 90, GREY, 3), shape('ellipse', 280, wy + 38, 392, wy + 142, ACC, 4));
  welcome.add(text(180, wy + 62, 'snaps to', 17, { c: GREY }), text(0, wy + 175, 'Next: use the arrow on the right to see every tool →', 21, { c: ACC, bold: true }));

  const pens = new Sheet('Pens').h1('Pens and ink');
  const row = (label: string, b: BrushKind | undefined, c: string, w: number) => {
    const y = pens.y + 18;
    pens.add(text(0, y - 12, label, 20, { bold: true }), pen(sine(190, y + 6, 360, 11, 2), c, w, { b, press: swell }));
    pens.y += 64;
  };
  row('Smooth ink', 'fn', 'ink', 4);
  row('Classic', undefined, BLUE, 4);
  row('Pencil', 'pc', 'ink', 4);
  row('Marker', 'mk', RED, 5);
  {
    const y = pens.y + 6;
    pens.add(pen([[0, y + 16], [330, y + 16]], YELLOW, 16, { hl: true }), text(0, y, 'Highlighter: mark what matters', 20, { bold: true }));
    pens.y += 56;
  }
  pens
    .h2('Settings that change how it feels')
    .p('Open Pen settings (the sliders at the right of the toolbar)\nto pick a style, set smoothing, switch palm rejection on\nor off, use scribble to erase, and choose the font for\nconverted text.', 20)
    .h2('Colours, sizes and the eraser')
    .p('• Tap a colour in the toolbar, or the rainbow circle for any\n  colour you like\n• Pick a pen size next to the colours\n• Eraser (E): erase just the part you touch, or whole items\n• Scribble over ink to rub it out (turn on Scribble to erase)', 20);

  const textPage = new Sheet('Text and shapes').h1('Text, shapes and pictures').h2('Text (T)');
  textPage.p('Tap anywhere and type. A small bar lets you choose the font\nand size, including handwriting fonts:', 20);
  const fonts: [FontKey, string][] = [['indie', 'Indie Flower'], ['hand', 'Caveat'], ['kalam', 'Kalam'], ['patrick', 'Patrick Hand'], ['apple', 'Homemade Apple']];
  fonts.forEach(([f, n]) => {
    textPage.add(text(24, textPage.y, `${n}: quick notes in my own hand`, 26, { f }));
    textPage.y += 44;
  });
  textPage.h2('Shapes (S)').p('Pick a shape and drag. Select it later to move or resize it.', 20);
  {
    const y = textPage.y + 8;
    const kinds = ['rect', 'round', 'ellipse', 'tri', 'dia', 'hex', 'star', 'arrow'];
    kinds.forEach((k, i) => textPage.add(shape(k, i * 76, y, i * 76 + 58, y + 58, [ACC, BLUE, GREEN, PURPLE, RED, ORANGE, YELLOW, GREY][i % 8], 3)));
    textPage.y += 92;
  }
  textPage
    .h2('Pictures and handwriting to text')
    .p('• The picture button in the toolbar inserts an image\n• Turn on Auto-convert to text in Pen settings: pause after\n  writing and it becomes typed text. Online conversion sends\n  the strokes to Google; the offline option stays on\n  your device.', 20);

  const library = new Sheet('Pages and library').h1('Pages, paper and the library');
  library
    .h2('Pages')
    .p('• The bar on the right adds, removes and copies pages\n• Open the thumbnails to see all pages and move them\n  with the up and down arrows\n• Add image as page turns a photo into a page to write on', 20)
    .h2('Paper')
    .p('Open Canvas background and grid (top bar) for Dots, Grid,\nRuled, Cross, Graph, Music and Isometric paper, plus colours\nand spacing. Every page can have its own.', 20)
    .h2('Library (L)')
    .p('See all notebooks as covers, search them by name and pin\nthe ones you use most to the top.', 20)
    .h2('PDFs')
    .p('Import PDF notebook (bottom of the sidebar) lets you write\non slides, forms and papers. Export gives you a PDF again.', 20);

  const share = new Sheet('Save, share, back up').h1('Save, share and back up')
    .p('Everything saves on this device by itself. Look for\n“Saved on this device” at the top.', 21)
    .h2('Export')
    .p('The arrow at the top right exports a page or the whole\nnotebook as PDF or PNG.', 20)
    .h2('Files and links')
    .p('• Save notebook as a file makes a .solarscribe file you can\n  send to anyone. Double-click it to open it.\n• Share notebook link puts the whole notebook inside a link,\n  with no server. Big notebooks or ones with pictures are\n  shared as a file instead.', 20)
    .h2('Backups and several devices')
    .p('• Back up everything saves all notebooks in one file\n• Auto-backup to a folder (Chrome or Edge): pick a folder in\n  Google Drive, iCloud, OneDrive or Dropbox and it syncs\n  your notes between your devices for you', 20)
    .h2('Offline and apps')
    .p('Solarscribe works without a connection. There are apps for\nWindows, macOS, Linux and Android on the GitHub releases\npage.', 20);

  const keys = new Sheet('Shortcuts and gestures').h1('Shortcuts and gestures').h2('Keyboard')
    .p(`1 or V   Select            2 or G   Hand (pan)\n3 or P   Pen               4 or H   Highlighter\n5 or E   Eraser            6 or T   Text\n7 or S   Shapes\n\n${cmdHint === '⌘K' ? '⌘' : 'Ctrl'} + Z   Undo     Shift + ${cmdHint === '⌘K' ? '⌘' : 'Ctrl'} + Z   Redo\n${cmdHint}   Commands     L   Library     ?   All shortcuts`, 19, { f: 'mono' })
    .h2('Touch')
    .p('• Pinch to zoom, drag with two fingers to pan\n• Tap with two fingers to undo, three fingers to redo\n• Palm rejection ignores your hand while the pen is near\n• Hold the pen still after a line or circle to snap it', 20);

  const tour = toBook('Start here: a tour', [welcome, pens, textPage, library, share, keys], width, height);

  // ================= EXAMPLES =================
  const cls = new Sheet('Biology: the cell', { c: 'auto', p: 'ruled' }).h1('Biology: the cell', 'kalam', BLUE);
  cls.add(text(430, 8, 'Tue 14 March', 22, { f: 'indie', c: GREY }));
  cls.p('• Nucleus: holds the DNA\n• Mitochondria: make energy (ATP)\n• Membrane: controls what comes in and out\n• Ribosomes: build proteins', 26, { f: 'kalam' });
  cls.add(pen([[24, 92], [260, 92]], YELLOW, 14, { hl: true }), pen(sine(0, 52, 300, 3, 2), ORANGE, 4, { b: 'fn', press: swell }));
  {
    const y = cls.y + 20;
    cls.add(shape('ellipse', 20, y, 300, y + 170, GREEN, 4), shape('ellipse', 120, y + 40, 200, y + 110, PURPLE, 3));
    cls.add(text(138, y + 62, 'nucleus', 20, { f: 'indie', c: PURPLE }), text(90, y + 128, 'cytoplasm', 19, { f: 'indie', c: GREEN }));
    cls.add(shape('arrow', 400, y + 10, 262, y + 60, RED, 3), text(404, y - 8, 'cell membrane', 21, { f: 'indie', c: RED }));
    cls.add(shape('arrow', 400, y + 110, 205, y + 80, PURPLE, 3), text(404, y + 100, 'holds the DNA', 21, { f: 'indie', c: PURPLE }));
    cls.y = y + 210;
  }
  cls.add(shape('round', 0, cls.y, 520, cls.y + 96, ACC, 3), text(18, cls.y + 12, 'Summary: cells are the smallest units of life; each part\nhas a job, and the nucleus is the control centre.', 22, { f: 'patrick' }));

  const meet = new Sheet('Project kickoff', { c: 'auto', p: 'dots' }).h1('Project kickoff', 'hand', PURPLE);
  meet.add(text(430, 14, 'Tue · 10:00', 24, { f: 'hand', c: GREY }));
  meet.h2('Agenda').p('1. Goals for the quarter\n2. Who does what\n3. Risks and next steps', 26, { f: 'hand' });
  meet.h2('Decisions');
  meet.add(pen([[0, meet.y + 18], [360, meet.y + 18]], YELLOW, 16, { hl: true }), text(0, meet.y, 'Launch moves to the 12th', 27, { f: 'hand', bold: true }));
  meet.y += 60;
  meet.h2('Action items');
  [['Maya', 'send the draft to the team', 'Fri', true], ['Sam', 'book the review meeting', 'Mon', false], ['Alex', 'update the budget sheet', 'Wed', false]].forEach(([who, what, due, done]) => {
    const y = meet.y;
    meet.add(shape('round', 0, y + 2, 26, y + 28, GREY, 2), text(40, y, `${who}: ${what}`, 25, { f: 'hand' }), text(430, y, String(due), 25, { f: 'hand', c: done ? GREEN : RED }));
    if (done) meet.add(pen(tick(4, y + 16), GREEN, 4, { b: 'fn', press: swell }));
    meet.y += 46;
  });

  const sketch = new Sheet('Sketch and diagram', { c: 'auto', p: 'dots' }).h1('Sketch and diagram');
  {
    const y = sketch.y + 10;
    const steps = ['Idea', 'Sketch', 'Test', 'Ship'];
    steps.forEach((s, i) => {
      const x = i * 150;
      sketch.add(shape('round', x, y, x + 110, y + 56, [ORANGE, BLUE, PURPLE, GREEN][i], 3), text(x + 26 - (s.length > 4 ? 2 : 0), y + 14, s, 24, { f: 'indie' }));
      if (i < 3) sketch.add(shape('arrow', x + 114, y + 28, x + 146, y + 28, GREY, 3));
    });
    sketch.y = y + 100;
  }
  {
    const y = sketch.y;
    // a little scene, drawn with strokes
    sketch.add(
      pen([[40, y + 150], [40, y + 80], [110, y + 30], [180, y + 80], [180, y + 150], [40, y + 150]], BLUE, 4, { b: 'fn', press: swell }),
      pen([[90, y + 150], [90, y + 100], [130, y + 100], [130, y + 150]], ORANGE, 4, { b: 'fn', press: swell }),
      pen(circle(290, y + 50, 26), YELLOW, 5, { b: 'mk' }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return pen([[290 + Math.cos(a) * 36, y + 50 + Math.sin(a) * 36], [290 + Math.cos(a) * 52, y + 50 + Math.sin(a) * 52]], YELLOW, 4, { b: 'fn', press: swell });
      }),
      pen([[390, y + 150], [390, y + 90]], '#8b5a2b', 6, { b: 'mk' }),
      pen(circle(390, y + 65, 38), GREEN, 5, { b: 'pc', press: swell }),
      pen([[0, y + 150], [520, y + 150]], GREEN, 4, { b: 'fn', press: swell })
    );
    sketch.add(text(0, y + 175, 'Draw anything. Zoom forever.', 26, { f: 'indie' }));
    sketch.y = y + 230;
  }

  const plan = new Sheet('Week of 13 March', { c: 'auto', p: 'grid' }).h1('This week', 'sans', GREEN);
  {
    const y = plan.y;
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((d, i) => {
      const x = i * 118;
      plan.add(shape('rect', x, y, x + 108, y + 40, [BLUE, PURPLE, GREEN, ORANGE, RED][i], 3), text(x + 28, y + 6, d, 24, { f: 'kalam' }));
      plan.add(shape('rect', x, y + 46, x + 108, y + 300, GREY, 2));
    });
    const tasks: [number, number, string, string][] = [[0, 0, 'Gym', GREEN], [0, 1, 'Maths\nhomework', BLUE], [1, 0, 'Team\nmeeting', PURPLE], [2, 0, 'Dentist\n4 pm', RED], [3, 1, 'Essay\ndraft', ORANGE], [4, 0, 'Movie\nnight', GREEN]];
    tasks.forEach(([col, row2, s, c]) => plan.add(text(col * 118 + 10, y + 56 + row2 * 80, s, 20, { f: 'patrick', c })));
    plan.add(pen([[3 * 118 + 8, y + 160], [3 * 118 + 100, y + 160]], YELLOW, 14, { hl: true }));
    plan.y = y + 330;
  }
  plan.p('Goals: finish the essay, 3 workouts, call Grandma', 24, { f: 'indie' });

  const math = new Sheet('Quadratics', { c: 'auto', p: 'graph' }).h1('Maths homework', 'kalam', BLUE);
  math.p('Solve  x² − 4x + 3 = 0\n\n(x − 1)(x − 3) = 0\nx = 1   or   x = 3', 28, { f: 'kalam' });
  {
    const y = math.y + 10;
    math.add(
      shape('line', 0, y + 110, 330, y + 110, GREY, 2),
      shape('line', 120, y, 120, y + 200, GREY, 2),
      pen(Array.from({ length: 41 }, (_, i) => { const x = -1 + (i * 5) / 40; return [120 + x * 52, y + 110 - (x * x - 4 * x + 3) * 24] as Pt; }).filter((p) => p[1] > y - 6 && p[1] < y + 205), RED, 4, { b: 'fn', press: swell })
    );
    math.add(text(340, y + 60, 'the curve crosses\nthe x-axis at 1 and 3', 20, { f: 'indie', c: RED }));
    math.add(shape('rect', 0, y + 225, 210, y + 275, GREEN, 3), text(16, y + 232, 'x = 1 or x = 3', 26, { f: 'kalam', c: GREEN }));
    math.y = y + 300;
  }

  const music = new Sheet('Practice plan', { c: 'auto', p: 'music' }).h1('Piano practice', 'indie', PURPLE);
  music.p('Scales, 10 minutes\nHands separately, then together\n\nNew piece, bars 1–8\nSlow first, then add the metronome\n\nFavourite song, for fun', 27, { f: 'indie' });
  music.add(pen([[0, music.y + 24], [300, music.y + 24]], YELLOW, 16, { hl: true }), text(0, music.y, 'Goal: play it at 90 beats a minute', 25, { f: 'indie', c: PURPLE }));

  const books = [
    tour,
    toBook('Example: class notes', [cls], width, height),
    toBook('Example: meeting notes', [meet], width, height),
    toBook('Example: sketch and diagram', [sketch], width, height),
    toBook('Example: weekly planner', [plan], width, height),
    toBook('Example: maths homework', [math], width, height),
    toBook('Example: music practice', [music], width, height),
  ];
  return books;
}

/** What a first launch starts with: the tour and the example notebooks. */
export function createSeedState(zoomHint: string, cmdHint: string): SolarscribeState {
  const books = createIntroNotebooks(zoomHint, cmdHint, typeof window === 'undefined' ? 1280 : window.innerWidth, typeof window === 'undefined' ? 800 : window.innerHeight);
  return { books, cur: books[0].id };
}
