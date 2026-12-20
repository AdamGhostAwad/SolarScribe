/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { isAndroidApp, isNativeApp } from '../platform/native';

const RELEASES_API = 'https://api.github.com/repos/AdamGhostAwad/SolarScribe/releases/latest';
export const RELEASES_PAGE = 'https://github.com/AdamGhostAwad/SolarScribe/releases/latest';
const KEY = 'solarscribe-update-check';

/** True when `latest` is a higher x.y.z than `current` (a leading "v" and extra suffixes are ignored). */
export function newerVersion(current: string, latest: string): boolean {
  const n = (v: string) => (/(\d+)\.(\d+)\.(\d+)/.exec(v) || []).slice(1).map(Number);
  const a = n(current);
  const b = n(latest);
  if (a.length !== 3 || b.length !== 3) return false;
  for (let i = 0; i < 3; i++) if (b[i] !== a[i]) return b[i] > a[i];
  return false;
}

/**
 * Android only: a sideloaded APK cannot replace itself silently, so once a day the app asks GitHub
 * for the latest release number and, if it is newer, offers to open the download page. The desktop
 * apps update themselves (see desktop/main.cjs). The website updates through its service worker.
 */
export async function checkAppUpdate(fetchFn: typeof fetch = fetch): Promise<{ version: string; url: string } | null> {
  if (!isNativeApp || !isAndroidApp() || !navigator.onLine) return null;
  try {
    const last = Number(localStorage.getItem(KEY) || '0');
    if (Date.now() - last < 24 * 3600 * 1000) return null;
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable: still check, once per launch */
  }
  try {
    const cur = /SolarscribeApp\/([\d.]+)/.exec(navigator.userAgent)?.[1] || '';
    const r = await fetchFn(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return null;
    const tag = String(((await r.json()) as { tag_name?: string }).tag_name || '');
    return newerVersion(cur, tag) ? { version: tag.replace(/^v/, ''), url: RELEASES_PAGE } : null;
  } catch {
    return null;
  }
}
