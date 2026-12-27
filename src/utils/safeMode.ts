/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/**
 * Safe graphics mode: no refraction glass, no blur, and no low-latency canvas hint (the ink canvas then
 * waits for the screen refresh, which is a little slower to follow the pen). A last resort for
 * computers whose graphics driver draws black or flickering areas. Turn it on with ?safe=1 on the
 * address (or in the app), off with ?safe=0. The choice is remembered on this device.
 */
export function safeGraphics(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('safe');
    if (q === '1') localStorage.setItem('ss-safe', '1');
    else if (q === '0') localStorage.removeItem('ss-safe');
    return localStorage.getItem('ss-safe') === '1';
  } catch {
    return false;
  }
}

/** Window area (CSS pixels squared) above which Windows computers use the compatible ink canvas in Automatic mode. */
export const LARGE_INK_AREA = 1_100_000;

/**
 * Whether the ink canvas should use the browser's low-latency mode ("desynchronized"). It follows the pen
 * fastest, but on some Windows graphics drivers it darkens the screen when the window is large. Automatic
 * mode therefore uses it everywhere except large Windows windows, with a margin so a window sitting near
 * the limit does not flip back and forth. 'on' and 'off' force the choice; safe graphics mode turns it off.
 */
export function inkLowLatency(mode: string | undefined, w: number, h: number, current: boolean | null, ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '', safe: boolean = safeGraphics()): boolean {
  if (safe || mode === 'off') return false;
  if (mode === 'on') return true;
  if (!/Windows/i.test(ua)) return true;
  const area = w * h;
  if (area > LARGE_INK_AREA) return false;
  if (area < LARGE_INK_AREA * 0.85) return true;
  return current ?? true;
}
