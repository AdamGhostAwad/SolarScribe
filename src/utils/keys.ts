/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/**
 * The key a shortcut should react to. On Latin layouts this is the printed key. On layouts without
 * Latin letters (Arabic, Russian, Greek…) the printed key is not an ASCII letter, so the physical
 * key position is used instead and the shortcuts keep working.
 */
export function shortcutKey(e: { key: string; code?: string }): string {
  const k = e.key.toLowerCase();
  if (e.key.length !== 1 || /^[\x20-\x7e]$/.test(e.key)) return k;
  const c = e.code || '';
  if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(c)) return c.slice(5);
  return k;
}
