/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */

/** True inside the desktop and Android apps (their user agent carries a SolarscribeApp marker). */
export const isNativeApp = typeof navigator !== 'undefined' && /SolarscribeApp/.test(navigator.userAgent);

/** True only inside the Android app, where browser-style downloads do not exist. */
export function isAndroidApp(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

/** Android: write the file to the app cache and open the system share sheet (Save to Files, Drive, …). */
export async function shareBlob(blob: Blob, filename: string): Promise<void> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const written = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
  await Share.share({ title: filename, url: written.uri, dialogTitle: 'Save or share' });
}
