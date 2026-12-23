/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/** One laser-pointer stroke. Points are in page coordinates with the time they were drawn. It is never saved. */
export interface LaserStroke {
  c: string;
  pts: [number, number, number][];
}

/** How long a point of the laser line stays visible, in milliseconds. */
export const LASER_LIFE = 1800;

/** 1 when just drawn, fading to 0 when its time is up. */
export const laserAlpha = (age: number): number => Math.max(0, 1 - age / LASER_LIFE);

/** Removes points whose time is up (and strokes left empty). Returns true while anything is still visible. */
export function pruneLasers(l: LaserStroke[], now: number): boolean {
  for (let i = l.length - 1; i >= 0; i--) {
    const s = l[i];
    while (s.pts.length && now - s.pts[0][2] >= LASER_LIFE) s.pts.shift();
    if (!s.pts.length) l.splice(i, 1);
  }
  return l.length > 0;
}

/** Draws the fading laser lines inside the page's transform (zoom z). */
export function drawLasers(x: CanvasRenderingContext2D, l: LaserStroke[], now: number, z: number): void {
  x.save();
  x.lineCap = 'round';
  x.lineJoin = 'round';
  for (const s of l) {
    for (let i = 0; i < s.pts.length; i++) {
      const p = s.pts[i];
      const q = i ? s.pts[i - 1] : p;
      const a = laserAlpha(now - p[2]);
      if (a <= 0) continue;
      x.strokeStyle = s.c;
      x.globalAlpha = a * 0.28; // soft glow
      x.lineWidth = 13 / z;
      x.beginPath();
      x.moveTo(q[0], q[1]);
      x.lineTo(p[0], p[1]);
      x.stroke();
      x.globalAlpha = a; // core
      x.lineWidth = 5 / z;
      x.beginPath();
      x.moveTo(q[0], q[1]);
      x.lineTo(p[0], p[1]);
      x.stroke();
      x.strokeStyle = '#ffffff'; // hot centre
      x.globalAlpha = a * 0.7;
      x.lineWidth = 1.8 / z;
      x.beginPath();
      x.moveTo(q[0], q[1]);
      x.lineTo(p[0], p[1]);
      x.stroke();
    }
  }
  x.restore();
}
