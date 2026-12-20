/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import {
  CanvasItem,
  EraseMask,
  ShapeItem,
  ShapeKind,
  StrokeItem,
  StrokePoint,
  TextItem,
  ViewState,
} from '../types/solarscribe';
import { fontCSS } from './theme';

export type BBox = [number, number, number, number];

let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
}

export const PTS: Record<string, (b: BBox) => [number, number][]> = {
  tri: (b) => [
    [(b[0] + b[2]) / 2, b[1]],
    [b[2], b[3]],
    [b[0], b[3]],
  ],
  dia: (b) => {
    const cx = (b[0] + b[2]) / 2;
    const cy = (b[1] + b[3]) / 2;
    return [
      [cx, b[1]],
      [b[2], cy],
      [cx, b[3]],
      [b[0], cy],
    ];
  },
  hex: (b) => {
    const w = b[2] - b[0];
    const cy = (b[1] + b[3]) / 2;
    return [
      [b[0] + w / 4, b[1]],
      [b[2] - w / 4, b[1]],
      [b[2], cy],
      [b[2] - w / 4, b[3]],
      [b[0] + w / 4, b[3]],
      [b[0], cy],
    ];
  },
  star: (b) => {
    const cx = (b[0] + b[2]) / 2;
    const cy = (b[1] + b[3]) / 2;
    const rx = (b[2] - b[0]) / 2;
    const ry = (b[3] - b[1]) / 2;
    const o: [number, number][] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 0.4 : 1;
      o.push([cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)]);
    }
    return o;
  },
};

function rpoly(n: number, off: number): (b: BBox) => [number, number][] {
  return (b) => {
    const o: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + off + (k * 2 * Math.PI) / n;
      o.push([Math.cos(a), Math.sin(a)]);
    }
    const xs = o.map((q) => q[0]);
    const ys = o.map((q) => q[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    return o.map((q) => [
      b[0] + ((q[0] - x0) / (x1 - x0)) * (b[2] - b[0]),
      b[1] + ((q[1] - y0) / (y1 - y0)) * (b[3] - b[1]),
    ]);
  };
}

Object.assign(PTS, {
  pent: rpoly(5, 0),
  hept: rpoly(7, 0),
  oct: rpoly(8, Math.PI / 8),
  rtri: (b: BBox) => [
    [b[0], b[1]],
    [b[0], b[3]],
    [b[2], b[3]],
  ],
  para: (b: BBox) => {
    const o = (b[2] - b[0]) * 0.25;
    return [
      [b[0] + o, b[1]],
      [b[2], b[1]],
      [b[2] - o, b[3]],
      [b[0], b[3]],
    ];
  },
  trap: (b: BBox) => {
    const o = (b[2] - b[0]) * 0.2;
    return [
      [b[0] + o, b[1]],
      [b[2] - o, b[1]],
      [b[2], b[3]],
      [b[0], b[3]],
    ];
  },
  rtrap: (b: BBox) => {
    const o = (b[2] - b[0]) * 0.3;
    return [
      [b[0], b[1]],
      [b[2] - o, b[1]],
      [b[2], b[3]],
      [b[0], b[3]],
    ];
  },
  kite: (b: BBox) => {
    const cx = (b[0] + b[2]) / 2;
    const y = b[1] + (b[3] - b[1]) * 0.38;
    return [
      [cx, b[1]],
      [b[2], y],
      [cx, b[3]],
      [b[0], y],
    ];
  },
  cross: (b: BBox) => {
    const w = b[2] - b[0];
    const h = b[3] - b[1];
    const x1 = b[0] + w / 3;
    const x2 = b[0] + (w * 2) / 3;
    const y1 = b[1] + h / 3;
    const y2 = b[1] + (h * 2) / 3;
    return [
      [x1, b[1]],
      [x2, b[1]],
      [x2, y1],
      [b[2], y1],
      [b[2], y2],
      [x2, y2],
      [x2, b[3]],
      [x1, b[3]],
      [x1, y2],
      [b[0], y2],
      [b[0], y1],
      [x1, y1],
    ];
  },
  semi: (b: BBox) => {
    const cx = (b[0] + b[2]) / 2;
    const rx = (b[2] - b[0]) / 2;
    const ry = b[3] - b[1];
    const o: [number, number][] = [];
    for (let k = 0; k <= 24; k++) {
      const t = Math.PI + (k * Math.PI) / 24;
      o.push([cx + rx * Math.cos(t), b[3] + ry * Math.sin(t)]);
    }
    return o;
  },
});

export function segd(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

export function bb(i: CanvasItem): BBox {
  if (i.t === 's') {
    let a = 1e9;
    let b = 1e9;
    let c = -1e9;
    let d = -1e9;
    for (const q of i.p) {
      a = Math.min(a, q[0]);
      b = Math.min(b, q[1]);
      c = Math.max(c, q[0]);
      d = Math.max(d, q[1]);
    }
    const r = i.w * (i.hl ? 2.5 : 1);
    return [a - r, b - r, c + r, d + r];
  }
  if (i.t === 't') {
    const L = i.s.split('\n');
    const ctx = getMeasureCtx();
    let maxW = 0;
    if (ctx) {
      ctx.font = fontCSS(i);
      maxW = Math.max(...L.map((l) => ctx.measureText(l).width));
    } else {
      maxW = Math.max(...L.map((l) => l.length * i.z * 0.56));
    }
    return [i.x, i.y, i.x + maxW, i.y + L.length * i.z * 1.3];
  }
  if (i.t === 'img') {
    return [i.x, i.y, i.x + i.w, i.y + i.h];
  }
  return [Math.min(i.x, i.x2), Math.min(i.y, i.y2), Math.max(i.x, i.x2), Math.max(i.y, i.y2)];
}

export function ubb(items: CanvasItem[]): BBox {
  let u: BBox = [1e9, 1e9, -1e9, -1e9];
  items.forEach((i) => {
    const q = bb(i);
    u = [Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[2], q[2]), Math.max(u[3], q[3])];
  });
  return u;
}

export function hit(i: CanvasItem, px: number, py: number, r: number): boolean {
  if (i.t === 's') {
    const p = i.p;
    const rr = r + i.w * (i.hl ? 2.5 : 0.7);
    for (let k = 0; k < p.length; k++) {
      const a = p[Math.max(k - 1, 0)];
      const b = p[k];
      if (segd(px, py, a[0], a[1], b[0], b[1]) < rr) return true;
    }
    return false;
  }
  if (i.t === 'h' && (i.k === 'arrow' || i.k === 'line' || i.k === 'darrow')) {
    return segd(px, py, i.x, i.y, i.x2, i.y2) < r + i.w;
  }
  const b = bb(i);
  return px > b[0] - r && px < b[2] + r && py > b[1] - r && py < b[3] + r;
}

export function pickItem(items: CanvasItem[], w: [number, number], zoom: number, type?: CanvasItem['t']): CanvasItem | null {
  for (let k = items.length - 1; k >= 0; k--) {
    if (type && items[k].t !== type) continue;
    if (hit(items[k], w[0], w[1], 8 / zoom)) return items[k];
  }
  return null;
}

export function shiftItem(i: CanvasItem, dx: number, dy: number): void {
  if (i.t === 's') {
    i.p.forEach((q) => {
      q[0] += dx;
      q[1] += dy;
    });
  } else if (i.t === 'h') {
    i.x += dx;
    i.y += dy;
    i.x2 += dx;
    i.y2 += dy;
  } else {
    i.x += dx;
    i.y += dy;
  }
  if ('er' in i && i.er) {
    i.er.forEach((e) => {
      e[0] += dx;
      e[2] += dx;
      e[1] += dy;
      e[3] += dy;
    });
  }
}

export function toWorld(clientX: number, clientY: number, rectLeft: number, rectTop: number, view: ViewState): [number, number] {
  return [(clientX - rectLeft - view.x) / view.z, (clientY - rectTop - view.y) / view.z];
}

export function zoomViewAt(
  view: ViewState,
  clientX: number,
  clientY: number,
  rectLeft: number,
  rectTop: number,
  factor: number
): ViewState {
  const sx = clientX - rectLeft;
  const sy = clientY - rectTop;
  const wx = (sx - view.x) / view.z;
  const wy = (sy - view.y) / view.z;
  const nz = Math.max(0.12, Math.min(8, view.z * factor));
  return {
    z: nz,
    x: sx - wx * nz,
    y: sy - wy * nz,
  };
}

export function capIv(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  fx: number,
  fy: number,
  wx: number,
  wy: number,
  rr: number
): [number, number] | null {
  const dx = bx - ax;
  const dy = by - ay;
  let lo = 1e9;
  let hi = -1e9;
  const add = (u: number, v: number) => {
    const uu = Math.max(u, 0);
    const vv = Math.min(v, 1);
    if (uu > vv) return;
    lo = Math.min(lo, uu);
    hi = Math.max(hi, vv);
  };
  for (const c of [
    [fx, fy],
    [wx, wy],
  ]) {
    const ex = ax - c[0];
    const ey = ay - c[1];
    const A = dx * dx + dy * dy;
    const Bq = ex * dx + ey * dy;
    const C = ex * ex + ey * ey - rr * rr;
    if (A < 1e-12) {
      if (C <= 0) add(0, 1);
      continue;
    }
    const D = Bq * Bq - A * C;
    if (D < 0) continue;
    const q = Math.sqrt(D);
    add((-Bq - q) / A, (-Bq + q) / A);
  }
  const ux = wx - fx;
  const uy = wy - fy;
  const L = Math.hypot(ux, uy);
  if (L > 1e-9) {
    const nx = ux / L;
    const ny = uy / L;
    const au = (ax - fx) * nx + (ay - fy) * ny;
    const av = -(ax - fx) * ny + (ay - fy) * nx;
    const du = dx * nx + dy * ny;
    const dv = -dx * ny + dy * nx;
    let t0 = 0;
    let t1 = 1;
    const clip = (pp: number, qq: number) => {
      if (Math.abs(pp) < 1e-12) return qq >= 0;
      const t = qq / pp;
      if (pp > 0) t1 = Math.min(t1, t);
      else t0 = Math.max(t0, t);
      return t0 <= t1;
    };
    if (clip(-du, au) && clip(du, L - au) && clip(-dv, av + rr) && clip(dv, rr - av)) {
      add(t0, t1);
    }
  }
  return hi - lo < 1e-7 ? null : [lo, hi];
}

export function cutPoly(
  p: StrokePoint[],
  f: [number, number],
  w: [number, number],
  rr: number,
  closed: boolean
): StrokePoint[][] | null {
  const n = p.length;
  if (n < 2) return null;
  const lerp = (a: StrokePoint, b: StrokePoint, t: number): StrokePoint => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const out: StrokePoint[][] = [];
  let run: StrokePoint[] = [];
  let cut = 0;
  if (segd(p[0][0], p[0][1], f[0], f[1], w[0], w[1]) < rr) cut = 1;
  else run.push(p[0]);
  for (let k = 1; k < n; k++) {
    const a = p[k - 1];
    const b = p[k];
    const iv = capIv(a[0], a[1], b[0], b[1], f[0], f[1], w[0], w[1], rr);
    if (!iv) {
      run.push(b);
      continue;
    }
    cut = 1;
    if (iv[0] > 0) run.push(lerp(a, b, iv[0]));
    if (run.length > 1) out.push(run);
    run = [];
    if (iv[1] < 1) run = [lerp(a, b, iv[1]), b];
  }
  if (!cut) return null;
  if (run.length > 1) out.push(run);
  if (
    closed &&
    out.length > 1 &&
    out[0][0] === p[0] &&
    out[out.length - 1][out[out.length - 1].length - 1] === p[n - 1]
  ) {
    const last = out.pop()!;
    out[0] = last.concat(out[0].slice(1));
  }
  return out;
}

export function eraseStroke(i: StrokeItem, f: [number, number], w: [number, number], r: number): StrokeItem[] | null {
  const rr = r + i.w * (i.hl ? 2.5 : 0.5);
  const p = i.p;
  if (p.length < 2) {
    return segd(p[0][0], p[0][1], f[0], f[1], w[0], w[1]) < rr + i.w * 0.7 ? [] : null;
  }
  const c = cutPoly(p, f, w, rr, false);
  return c ? c.map((q) => ({ ...i, p: q })) : null;
}

export function shapePolys(i: ShapeItem): { p: StrokePoint[]; closed: boolean }[] {
  const b = bb(i);
  const P: { p: StrokePoint[]; closed: boolean }[] = [];
  const pt = (q: [number, number]): StrokePoint => [q[0], q[1], 0.5];
  const poly = (pts: [number, number][], closed: boolean) => {
    const q = pts.map(pt);
    if (closed) q.push(pt(pts[0]));
    const d: StrokePoint[] = [q[0]];
    for (let k = 1; k < q.length; k++) {
      const a = q[k - 1];
      const c = q[k];
      const n = Math.min(Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2), 600);
      for (let j = 1; j < n; j++) {
        d.push([a[0] + ((c[0] - a[0]) * j) / n, a[1] + ((c[1] - a[1]) * j) / n, 0.5]);
      }
      d.push(c);
    }
    P.push({ p: d, closed });
  };
  const w = b[2] - b[0];
  const h = b[3] - b[1];
  if (i.k === 'rect') {
    poly(
      [
        [b[0], b[1]],
        [b[2], b[1]],
        [b[2], b[3]],
        [b[0], b[3]],
      ],
      true
    );
  } else if (i.k === 'ellipse') {
    const cx = (b[0] + b[2]) / 2;
    const cy = (b[1] + b[3]) / 2;
    const rx = w / 2;
    const ry = h / 2;
    const n = Math.max(36, Math.min(720, Math.ceil((2 * Math.PI * Math.max(rx, ry)) / 3)));
    const o: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n;
      o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    poly(o, true);
  } else if (i.k === 'round') {
    const rd = Math.min(24, w / 4, h / 4);
    const o: [number, number][] = [];
    const arc = (cx: number, cy: number, a0: number) => {
      for (let k = 0; k <= 8; k++) {
        const a = a0 + (k * Math.PI) / 16;
        o.push([cx + rd * Math.cos(a), cy + rd * Math.sin(a)]);
      }
    };
    arc(b[2] - rd, b[1] + rd, -Math.PI / 2);
    arc(b[2] - rd, b[3] - rd, 0);
    arc(b[0] + rd, b[3] - rd, Math.PI / 2);
    arc(b[0] + rd, b[1] + rd, Math.PI);
    poly(o, true);
  } else if (i.pn && i.pn.length > 2) {
    poly(
      i.pn.map((q) => [b[0] + q[0] * w, b[1] + q[1] * h]),
      true
    );
  } else if (PTS[i.k]) {
    let pp = PTS[i.k](b);
    if (i.fx || i.fy) {
      pp = pp.map((q) => [i.fx ? b[0] + b[2] - q[0] : q[0], i.fy ? b[1] + b[3] - q[1] : q[1]]);
    }
    poly(pp, true);
  } else {
    poly(
      [
        [i.x, i.y],
        [i.x2, i.y2],
      ],
      false
    );
    if (i.k !== 'line') {
      const a = Math.atan2(i.y2 - i.y, i.x2 - i.x);
      const L = 12 + i.w * 2;
      for (const sg of [-0.5, 0.5]) {
        poly(
          [
            [i.x2, i.y2],
            [i.x2 - L * Math.cos(a + sg), i.y2 - L * Math.sin(a + sg)],
          ],
          false
        );
        if (i.k === 'darrow') {
          poly(
            [
              [i.x, i.y],
              [i.x + L * Math.cos(a + sg), i.y + L * Math.sin(a + sg)],
            ],
            false
          );
        }
      }
    }
  }
  return P;
}

export function eraseShape(i: ShapeItem, f: [number, number], w: [number, number], r: number): StrokeItem[] | null {
  const rr = r + i.w * 0.5;
  const P = shapePolys(i);
  const res: StrokePoint[][] = [];
  let any = 0;
  for (const o of P) {
    const c = cutPoly(o.p, f, w, rr, o.closed);
    if (c) {
      any = 1;
      c.forEach((q) => res.push(q));
    } else {
      res.push(o.p);
    }
  }
  if (!any) return null;
  return res.map((q) => {
    const n: StrokeItem = { t: 's', c: i.c, w: i.w, hl: 0, p: q };
    if (i.gid) n.gid = i.gid;
    return n;
  });
}

export function eraseMask(i: TextItem | Extract<CanvasItem, { t: 'img' }>, f: [number, number], w: [number, number], r: number): boolean {
  const x0 = Math.min(f[0], w[0]) - r;
  const x1 = Math.max(f[0], w[0]) + r;
  const y0 = Math.min(f[1], w[1]) - r;
  const y1 = Math.max(f[1], w[1]) + r;
  if (i.t === 't' && (i.x > x1 || i.y > y1)) return false;
  const b = bb(i);
  if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) return false;
  const e: EraseMask[] = i.er || (i.er = []);
  const l = e[e.length - 1];
  if (l && l[4] === r && Math.hypot(l[2] - f[0], l[3] - f[1]) < 0.01) {
    const ax = l[2] - l[0];
    const ay = l[3] - l[1];
    const bx = w[0] - f[0];
    const by = w[1] - f[1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 1e-6 || lb < 1e-6 || (ax * bx + ay * by) / (la * lb) > 0.995) {
      l[2] = w[0];
      l[3] = w[1];
      return true;
    }
  }
  if (e.length < 4000) e.push([f[0], f[1], w[0], w[1], r]);
  return true;
}

// Corner-based shape recognition for Hold-to-Snap & Auto-Shape
function dseg(q: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

function resamp(p: StrokePoint[], n: number): [number, number][] | null {
  const L = [0];
  for (let i = 1; i < p.length; i++) {
    L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  }
  const T = L[L.length - 1];
  if (!T) return null;
  const o: [number, number][] = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = (T * i) / (n - 1);
    while (j < p.length - 1 && L[j] < d) j++;
    const a = p[j - 1];
    const b = p[j];
    const s = L[j] - L[j - 1] || 1;
    const t = Math.min(1, Math.max(0, (d - L[j - 1]) / s));
    o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return o;
}

function polyFit(P: [number, number][], k: number, D: number) {
  const n = P.length;
  let cx = 0;
  let cy = 0;
  P.forEach((q) => {
    cx += q[0];
    cy += q[1];
  });
  cx /= n;
  cy /= n;
  let A = 0;
  let m = -1;
  P.forEach((q, i) => {
    const d = Math.hypot(q[0] - cx, q[1] - cy);
    if (d > m) {
      m = d;
      A = i;
    }
  });
  let B = 0;
  m = -1;
  P.forEach((q, i) => {
    const d = Math.hypot(q[0] - P[A][0], q[1] - P[A][1]);
    if (d > m) {
      m = d;
      B = i;
    }
  });
  const V = [A, B].sort((a, b) => a - b);
  const dpoly = (q: [number, number], verts: number[]) => {
    let min = 1e9;
    for (let j = 0; j < verts.length; j++) {
      min = Math.min(min, dseg(q, P[verts[j]], P[verts[(j + 1) % verts.length]]));
    }
    return min;
  };
  while (V.length < k) {
    let bi = -1;
    let bd = -1;
    for (let i = 0; i < n; i++) {
      if (V.includes(i)) continue;
      const d = dpoly(P[i], V);
      if (d > bd) {
        bd = d;
        bi = i;
      }
    }
    if (bi < 0) break;
    V.push(bi);
    V.sort((a, b) => a - b);
  }
  const K = V.length;
  const lines: { c: [number, number]; d: [number, number] }[] = [];
  for (let j = 0; j < K; j++) {
    const i0 = V[j];
    const i1 = V[(j + 1) % K];
    const idx: number[] = [];
    if (i1 > i0) {
      for (let i = i0; i <= i1; i++) idx.push(i);
    } else {
      for (let i = i0; i < n; i++) idx.push(i);
      for (let i = 0; i <= i1; i++) idx.push(i);
    }
    const cut = Math.floor(idx.length * 0.15);
    const use = idx.slice(cut, idx.length - cut || undefined);
    const pts = (use.length >= 3 ? use : idx).map((i) => P[i]);
    let mx = 0;
    let my = 0;
    pts.forEach((q) => {
      mx += q[0];
      my += q[1];
    });
    mx /= pts.length;
    my /= pts.length;
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    pts.forEach((q) => {
      const dx = q[0] - mx;
      const dy = q[1] - my;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    });
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    lines.push({ c: [mx, my], d: [Math.cos(th), Math.sin(th)] });
  }
  const W: [number, number][] = [];
  for (let j = 0; j < K; j++) {
    const a = lines[(j + K - 1) % K];
    const b = lines[j];
    const raw = P[V[j]];
    const den = a.d[0] * b.d[1] - a.d[1] * b.d[0];
    let v: [number, number] = raw;
    if (Math.abs(den) > 0.2) {
      const t = ((b.c[0] - a.c[0]) * b.d[1] - (b.c[1] - a.c[1]) * b.d[0]) / den;
      const q: [number, number] = [a.c[0] + a.d[0] * t, a.c[1] + a.d[1] * t];
      if (Math.hypot(q[0] - raw[0], q[1] - raw[1]) < 0.18 * D) v = q;
    }
    W.push(v);
  }
  let e = 0;
  const ds: number[] = [];
  P.forEach((q) => {
    let min = 1e9;
    for (let j = 0; j < K; j++) min = Math.min(min, dseg(q, W[j], W[(j + 1) % K]));
    e += min;
    ds.push(min);
  });
  ds.sort((a, b) => a - b);
  return { V: W, err: e / n / D, max: ds[Math.floor(0.94 * (n - 1))] / D };
}

function vAngles(V: [number, number][]): number[] {
  const K = V.length;
  return V.map((v, i) => {
    const a = V[(i + K - 1) % K];
    const b = V[(i + 1) % K];
    const u = [a[0] - v[0], a[1] - v[1]];
    const w = [b[0] - v[0], b[1] - v[1]];
    return (
      (Math.acos(
        Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(w[0], w[1]) || 1)))
      ) *
        180) /
      Math.PI
    );
  });
}

function vConvex(V: [number, number][]): boolean {
  let s = 0;
  for (let i = 0; i < V.length; i++) {
    const a = V[i];
    const b = V[(i + 1) % V.length];
    const c = V[(i + 2) % V.length];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-9) continue;
    const g = z > 0 ? 1 : -1;
    if (!s) s = g;
    else if (g !== s) return false;
  }
  return true;
}

function vStraight(P: [number, number][], V: [number, number][], D: number): number {
  const K = V.length;
  const cnt = Array(K).fill(0);
  const ok = Array(K).fill(0);
  P.forEach((q) => {
    let m = 1e9;
    let k = 0;
    for (let j = 0; j < K; j++) {
      const d = dseg(q, V[j], V[(j + 1) % K]);
      if (d < m) {
        m = d;
        k = j;
      }
    }
    cnt[k]++;
    if (m < 0.014 * D) ok[k]++;
  });
  let n = 0;
  for (let j = 0; j < K; j++) if (cnt[j] >= 5 && ok[j] / cnt[j] >= 0.8) n++;
  return n;
}

function vRegular(V: [number, number][]): [number, number][] {
  const n = V.length;
  let cx = 0;
  let cy = 0;
  V.forEach((v) => {
    cx += v[0];
    cy += v[1];
  });
  cx /= n;
  cy /= n;
  let r = 0;
  V.forEach((v) => (r += Math.hypot(v[0] - cx, v[1] - cy)));
  r /= n;
  let sx = 0;
  let sy = 0;
  V.forEach((v, i) => {
    const a = Math.atan2(v[1] - cy, v[0] - cx) - (2 * Math.PI * i) / n;
    sx += Math.cos(a);
    sy += Math.sin(a);
  });
  const ph = Math.atan2(sy, sx);
  return V.map((_, i) => [cx + r * Math.cos(ph + (2 * Math.PI * i) / n), cy + r * Math.sin(ph + (2 * Math.PI * i) / n)]);
}

function vIsRegular(V: [number, number][]): boolean {
  const n = V.length;
  const S = V.map((v, i) => Math.hypot(V[(i + 1) % n][0] - v[0], V[(i + 1) % n][1] - v[1]));
  const m = S.reduce((a, b) => a + b) / n;
  if (S.some((z) => Math.abs(z - m) > 0.28 * m)) return false;
  const ia = (180 * (n - 2)) / n;
  return vAngles(V).every((a) => Math.abs(a - ia) < 22);
}

function polyShape(p: StrokePoint[]): { k: string; V: [number, number][] } | null {
  if (p.length < 6) return null;
  const P = resamp(p, 96);
  if (!P) return null;
  let u: BBox = [1e9, 1e9, -1e9, -1e9];
  P.forEach((q) => {
    u = [Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[2], q[0]), Math.max(u[3], q[1])];
  });
  const D = Math.hypot(u[2] - u[0], u[3] - u[1]);
  if (!D) return null;
  const f: Record<number, ReturnType<typeof polyFit>> = {};
  for (const k of [3, 4, 5, 6]) f[k] = polyFit(P, k, D);
  const ok = (k: number, e: number, m: number) => f[k].err <= e && f[k].max <= m && vConvex(f[k].V);
  const minA = (V: [number, number][]) => Math.min(...vAngles(V));
  const side = (V: [number, number][]) =>
    V.map((v, i) => Math.hypot(V[(i + 1) % V.length][0] - v[0], V[(i + 1) % V.length][1] - v[1]) / D);
  const real4 = (V: [number, number][]) => {
    const A = vAngles(V);
    return Math.min(...side(V)) >= 0.09 && Math.max(...A) <= 162 && Math.min(...A) >= 25;
  };
  const quadWins =
    ok(4, 0.009, 0.055) &&
    real4(f[4].V) &&
    f[4].err / (f[3].err || 1e-9) < 0.5 &&
    Math.min(...side(f[4].V)) >= 0.14 &&
    Math.max(...vAngles(f[4].V)) <= 150;
  if (!quadWins && ok(3, 0.04, 0.09) && minA(f[3].V) >= 5 && (f[3].err <= 0.014 || vStraight(P, f[3].V, D) >= 3)) {
    return { k: 'tri', V: f[3].V };
  }
  if (ok(4, 0.009, 0.055) && real4(f[4].V)) return { k: 'quad', V: f[4].V };
  if (ok(5, 0.009, 0.06) && f[5].err < 0.6 * f[4].err && vIsRegular(f[5].V)) return { k: 'pent', V: vRegular(f[5].V) };
  if (ok(6, 0.009, 0.06) && f[6].err < 0.6 * f[5].err && f[6].err < 0.6 * f[4].err && vIsRegular(f[6].V)) {
    return { k: 'hex', V: vRegular(f[6].V) };
  }
  return null;
}

function polyItem(r: { k: string; V: [number, number][] }, c: StrokeItem): ShapeItem | null {
  const V = r.V;
  let u: BBox = [1e9, 1e9, -1e9, -1e9];
  V.forEach((q) => {
    u = [Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[2], q[0]), Math.max(u[3], q[1])];
  });
  const W = u[2] - u[0];
  const H = u[3] - u[1];
  if (W < 1e-6 || H < 1e-6) return null;
  const base = { t: 'h' as const, x: u[0], y: u[1], x2: u[2], y2: u[3], c: c.c, w: c.w };
  const pn = (): [number, number][] => V.map((q) => [+((q[0] - u[0]) / W).toFixed(4), +((q[1] - u[1]) / H).toFixed(4)]);
  let k = r.k;
  if (k === 'quad') {
    const A = vAngles(V);
    const d = (i: number): [number, number] => [V[(i + 1) % 4][0] - V[i][0], V[(i + 1) % 4][1] - V[i][1]];
    const S = [0, 1, 2, 3].map((i) => Math.hypot(...d(i)));
    const dd = (a: [number, number], b: [number, number]) => {
      let z = (Math.abs(Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])) * 180) / Math.PI;
      z %= 180;
      return Math.min(z, 180 - z);
    };
    const axis = (i: number) => {
      const a = ((Math.abs(Math.atan2(d(i)[1], d(i)[0])) * 180) / Math.PI) % 90;
      return Math.min(a, 90 - a) < 9;
    };
    const par = (i: number, j: number) => dd(d(i), d(j)) < 12;
    const cx = (u[0] + u[2]) / 2;
    const cy = (u[1] + u[3]) / 2;
    const mx = Math.max(W, H);
    const M: [number, number][] = [
      [cx, u[1]],
      [u[2], cy],
      [cx, u[3]],
      [u[0], cy],
    ];
    if (M.every((m) => V.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 0.08 * mx))) {
      return { ...base, k: 'dia' };
    }
    if (A.every((a) => Math.abs(a - 90) < 13)) {
      if ([0, 1, 2, 3].every(axis)) {
        if (Math.abs(W - H) < 0.15 * mx) {
          const R = (W + H) / 4;
          return { ...base, k: 'rect', x: cx - R, y: cy - R, x2: cx + R, y2: cy + R };
        }
        return { ...base, k: 'rect' };
      }
      return { ...base, k: 'poly', pn: pn() };
    }
    const kite =
      (Math.abs(S[0] - S[1]) < 0.15 * Math.max(S[0], S[1]) && Math.abs(S[2] - S[3]) < 0.15 * Math.max(S[2], S[3])) ||
      (Math.abs(S[1] - S[2]) < 0.15 * Math.max(S[1], S[2]) && Math.abs(S[3] - S[0]) < 0.15 * Math.max(S[3], S[0]));
    k = par(0, 2) && par(1, 3) ? 'para' : kite ? 'kite' : par(0, 2) || par(1, 3) ? 'trap' : 'poly';
  }
  return { ...base, k: k as ShapeKind, pn: pn() };
}

export function classifyStrokeToShape(c: StrokeItem, zoom: number, strict: boolean): ShapeItem | null {
  const p = c.p;
  if (p.length < 6) return null;
  const a = p[0];
  const z = p[p.length - 1];
  const L = Math.hypot(z[0] - a[0], z[1] - a[1]);
  let u: BBox = [1e9, 1e9, -1e9, -1e9];
  p.forEach((q) => {
    u = [Math.min(u[0], q[0]), Math.min(u[1], q[1]), Math.max(u[2], q[0]), Math.max(u[3], q[1])];
  });
  const W = u[2] - u[0];
  const Hh = u[3] - u[1];
  const D = Math.hypot(W, Hh);
  const mn = Math.min(W, Hh);
  const mx = Math.max(W, Hh);
  if (strict && mx * zoom < 90) return null;
  const dev = Math.max(...p.map((q) => Math.abs((z[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (z[1] - a[1])) / (L || 1)));
  if (L > (strict ? 110 : 20) / zoom && dev < 0.05 * L) {
    return { t: 'h', k: 'line', x: a[0], y: a[1], x2: z[0], y2: z[1], c: c.c, w: c.w };
  }
  if (L >= 0.3 * D || mn * zoom < (strict ? 45 : 30)) return null;
  const ps = polyShape(p);
  if (ps) {
    const o = polyItem(ps, c);
    if (o) return o;
  }
  const cx = (u[0] + u[2]) / 2;
  const cy = (u[1] + u[3]) / 2;
  const rx = W / 2 || 1;
  const ry = Hh / 2 || 1;
  const err = p.reduce((s, q) => s + Math.abs(Math.hypot((q[0] - cx) / rx, (q[1] - cy) / ry) - 1), 0) / p.length;
  if (err < 0.2) {
    if (Math.abs(W - Hh) < 0.22 * mx) {
      const r = (W + Hh) / 4;
      return { t: 'h', k: 'ellipse', x: cx - r, y: cy - r, x2: cx + r, y2: cy + r, c: c.c, w: c.w };
    }
    return { t: 'h', k: 'ellipse', x: u[0], y: u[1], x2: u[2], y2: u[3], c: c.c, w: c.w };
  }
  return null;
}

export function findScribbledItems(c: StrokeItem, items: CanvasItem[], zoom: number): CanvasItem[] {
  const p = c.p;
  if (p.length < 14) return [];
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  let L = 0;
  p.forEach((q, k) => {
    x0 = Math.min(x0, q[0]);
    y0 = Math.min(y0, q[1]);
    x1 = Math.max(x1, q[0]);
    y1 = Math.max(y1, q[1]);
    if (k) L += Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]);
  });
  const D = Math.hypot(x1 - x0, y1 - y0);
  if (D * zoom < 28 || L / D < 2.2) return [];
  const h = 9 / zoom;
  let best = 0;
  for (const a of [0, 1] as const) {
    let dir = 0;
    let ext = p[0][a];
    let n = 0;
    for (const q of p) {
      const v = q[a];
      if (!dir) {
        if (Math.abs(v - ext) >= h) {
          dir = v > ext ? 1 : -1;
          ext = v;
        }
      } else if (dir > 0) {
        if (v > ext) ext = v;
        else if (ext - v >= h) {
          dir = -1;
          ext = v;
          n++;
        }
      } else {
        if (v < ext) ext = v;
        else if (v - ext >= h) {
          dir = 1;
          ext = v;
          n++;
        }
      }
    }
    best = Math.max(best, n);
  }
  if (best < 5) return [];
  const m = 8 / zoom;
  const X0 = x0 - m;
  const Y0 = y0 - m;
  const X1 = x1 + m;
  const Y1 = y1 + m;
  return items.filter((i) => {
    if (i === c) return false;
    if (i.t === 's') {
      let n = 0;
      for (const q of i.p) if (q[0] >= X0 && q[0] <= X1 && q[1] >= Y0 && q[1] <= Y1) n++;
      return n / i.p.length >= 0.6;
    }
    const q = bb(i);
    const w = Math.min(q[2], X1) - Math.max(q[0], X0);
    const h2 = Math.min(q[3], Y1) - Math.max(q[1], Y0);
    if (w <= 0 || h2 <= 0) return false;
    const ar = (q[2] - q[0]) * (q[3] - q[1]);
    return ar > 0 && (w * h2) / ar >= 0.35;
  });
}

export function groupLines(st: StrokeItem[], allItems: CanvasItem[]): StrokeItem[][] {
  const info = st.map((i) => {
    const q = bb(i);
    return { i, q, cy: (q[1] + q[3]) / 2, size: Math.max(q[2] - q[0], q[3] - q[1]) };
  });
  // Small marks (Arabic dots, madda on آ, hamza, the dot of an "i") sit above or below the
  // letters, so judged by their own height they would start a line of their own. Group the
  // letters first, then attach each mark to the nearest line.
  const sizes = info.map((x) => x.size).sort((a, b) => a - b);
  const ref = sizes[Math.floor(sizes.length * 0.75)] || 0;
  const isMark = (x: { size: number }) => ref > 0 && x.size < ref * 0.3;
  const body = info.filter((x) => !isMark(x));
  const marks = info.filter(isMark);
  const base = body.length ? body : info;
  const L: { s: StrokeItem[]; y0: number; y1: number; x0: number; x1: number }[] = [];
  [...base]
    .sort((a, b) => a.cy - b.cy)
    .forEach(({ i, q, cy }) => {
      const l = L[L.length - 1];
      const mh = l ? Math.max(l.y1 - l.y0, 10) : 0;
      if (l && cy >= l.y0 - 0.3 * mh && cy <= l.y1 + 0.3 * mh) {
        l.s.push(i);
        l.y0 = Math.min(l.y0, q[1]);
        l.y1 = Math.max(l.y1, q[3]);
        l.x0 = Math.min(l.x0, q[0]);
        l.x1 = Math.max(l.x1, q[2]);
      } else {
        L.push({ s: [i], y0: q[1], y1: q[3], x0: q[0], x1: q[2] });
      }
    });
  if (body.length) {
    for (const m of marks) {
      let best = -1;
      let bd = Infinity;
      L.forEach((l, k) => {
        const h = Math.max(l.y1 - l.y0, 10);
        const cx = (m.q[0] + m.q[2]) / 2;
        if (cx < l.x0 - h || cx > l.x1 + h) return;
        const d = m.cy < l.y0 ? l.y0 - m.cy : m.cy > l.y1 ? m.cy - l.y1 : 0;
        if (d <= 1.2 * h && d < bd) {
          bd = d;
          best = k;
        }
      });
      if (best >= 0) {
        const l = L[best];
        l.s.push(m.i);
        l.y0 = Math.min(l.y0, m.q[1]);
        l.y1 = Math.max(l.y1, m.q[3]);
      } else L.push({ s: [m.i], y0: m.q[1], y1: m.q[3], x0: m.q[0], x1: m.q[2] });
    }
  }
  return L.sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2).map((l) => l.s.sort((a, b) => allItems.indexOf(a) - allItems.indexOf(b)));
}
