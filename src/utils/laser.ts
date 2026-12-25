/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { getStroke } from 'perfect-freehand';

/** One laser-pointer stroke. Points are in page coordinates with the time they were drawn. It is never saved. */
export interface LaserStroke {
  c: string;
  pts: [number, number, number][];
}

/** Default time a point of the laser line stays visible, in milliseconds (the user can change it, 2 to 8 s). */
export const DEFAULT_LASER_LIFE = 4000;
let life = DEFAULT_LASER_LIFE;
export const setLaserLife = (ms: number): void => {
  life = Math.min(8000, Math.max(1500, ms || DEFAULT_LASER_LIFE));
};
export const laserLife = (): number => life;

/** 1 when just drawn, fading to 0 when its time is up. */
export const laserAlpha = (age: number): number => Math.max(0, 1 - age / life);

/** Removes points whose time is up (and strokes left empty). Returns true while anything is still visible. */
export function pruneLasers(l: LaserStroke[], now: number): boolean {
  for (let i = l.length - 1; i >= 0; i--) {
    const s = l[i];
    while (s.pts.length && now - s.pts[0][2] >= life) s.pts.shift();
    if (!s.pts.length) l.splice(i, 1);
  }
  return l.length > 0;
}

function outlinePath(o: number[][]): Path2D {
  const p = new Path2D();
  if (o.length < 2) return p;
  p.moveTo(o[0][0], o[0][1]);
  for (let i = 1; i < o.length - 1; i++) p.quadraticCurveTo(o[i][0], o[i][1], (o[i][0] + o[i + 1][0]) / 2, (o[i][1] + o[i + 1][1]) / 2);
  p.closePath();
  return p;
}

/**
 * Draws the laser lines inside the page's transform (zoom z). Each line is ONE smooth shape that is
 * thickest at the pen and tapers to nothing as it ages, so it reads as a glowing comet trail and not
 * as separate dots (overlapping translucent round caps made beads).
 */
export function drawLasers(x: CanvasRenderingContext2D, l: LaserStroke[], now: number, z: number): void {
  x.save();
  for (const s of l) {
    const pts = s.pts.map((p) => [p[0], p[1], Math.max(0.002, laserAlpha(now - p[2]) ** 0.65)]);
    if (!pts.length) continue;
    const layers: [number, string, number][] = [
      [8 / z, s.c, 0.26], // soft glow
      [3.2 / z, s.c, 0.95], // core
      [1.1 / z, '#ffffff', 0.9], // hot centre
    ];
    for (const [r, colour, a] of layers) {
      const o = getStroke(pts, {
        size: r,
        thinning: 1,
        smoothing: 0.65,
        streamline: 0.45,
        simulatePressure: false,
        last: true,
        start: { cap: true, taper: 0 },
        end: { cap: true, taper: 0 },
      });
      x.globalAlpha = a;
      x.fillStyle = colour;
      if (o.length < 3) {
        const p = pts[pts.length - 1];
        x.beginPath();
        x.arc(p[0], p[1], r * p[2], 0, Math.PI * 2);
        x.fill();
      } else x.fill(outlinePath(o));
    }
  }
  x.restore();
}
