/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/**
 * Safe graphics mode: no refraction glass, no blur, and no low-latency canvas hint. A last resort for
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

/** The low-latency canvas hint is known to draw black canvases on some Windows graphics drivers. */
export function lowLatencyCanvas(): boolean {
  return typeof navigator !== 'undefined' && !/Windows/i.test(navigator.userAgent) && !safeGraphics();
}
