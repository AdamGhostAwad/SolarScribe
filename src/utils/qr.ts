/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/** Most a QR code can hold in binary mode at the lowest error correction (version 40-L). */
export const QR_MAX_BYTES = 2953;

export function fitsInQr(text: string): boolean {
  return new TextEncoder().encode(text).length <= QR_MAX_BYTES;
}

/** Square matrix of QR modules (true = dark). Loaded on demand so it never slows the first paint. */
export async function qrMatrix(text: string): Promise<boolean[][]> {
  if (!fitsInQr(text)) throw new Error('too large for a QR code');
  const { default: qrcode } = await import('qrcode-generator');
  const q = qrcode(0, 'L'); // type 0 = smallest version that fits
  q.addData(text, 'Byte');
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/** Black-on-white SVG with the 4-module quiet zone scanners need, whatever the app theme. */
export function qrSvg(m: boolean[][]): string {
  const n = m.length + 8;
  let d = '';
  m.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      if (!row[c]) { c++; continue; }
      let e = c;
      while (e < row.length && row[e]) e++;
      d += `M${c + 4} ${r + 4}h${e - c}v1h-${e - c}z`;
      c = e;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
