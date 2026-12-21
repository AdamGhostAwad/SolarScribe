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

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Share a link: the system share sheet where there is one, otherwise copy it. */
export async function shareText(url: string, title: string): Promise<ShareOutcome> {
  try {
    if (isAndroidApp()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, url, dialogTitle: 'Share notebook' });
      return 'shared';
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title, url });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    // Older browsers and embedded views: fall back to the classic copy command
    try {
      const t = document.createElement('textarea');
      t.value = url;
      t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }
}

export interface OpenedFile {
  name: string;
  bytes: Uint8Array;
}

/**
 * Files the system hands to the app: a double-click on desktop, "Open with" on Android, or a file opened
 * through the installed web app. Returns a function that stops listening.
 */
export function onOpenedFile(cb: (f: OpenedFile) => void): () => void {
  const w = window as unknown as {
    launchQueue?: { setConsumer: (fn: (p: { files?: { getFile: () => Promise<File> }[] }) => void) => void };
    solarscribeNative?: { onOpenFile?: (fn: (f: { name: string; bytes: ArrayLike<number> }) => void) => void; onOpenLink?: (fn: (hash: string) => void) => void };
  };
  let live = true;
  w.launchQueue?.setConsumer(async (params) => {
    for (const h of params.files || []) {
      try {
        const f = await h.getFile();
        if (live) cb({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      } catch {
        /* unreadable file */
      }
    }
  });
  w.solarscribeNative?.onOpenFile?.((f) => {
    if (live) cb({ name: f.name, bytes: f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes) });
  });
  // solarscribe://open#data=... on desktop: the main process validated the fragment; the app still asks before importing.
  w.solarscribeNative?.onOpenLink?.((h) => {
    if (live && /^#data=[A-Za-z0-9_-]+$/.test(h)) location.hash = h;
  });
  let removeAndroid: (() => void) | null = null;
  if (isAndroidApp()) {
    void (async () => {
      const [{ App }, { Capacitor }] = await Promise.all([import('@capacitor/app'), import('@capacitor/core')]);
      const open = async (url: string) => {
        // A shared-notebook link (Android App Links): hand the fragment to the app, which asks before importing.
        const share = /^https:\/\/solarscribe\.vercel\.app\/?(#data=[A-Za-z0-9_-]+)$/.exec(url);
        if (share) {
          location.hash = share[1];
          return;
        }
        if (!/^(content|file):/.test(url)) return;
        try {
          const res = await fetch(Capacitor.convertFileSrc(url));
          const name = decodeURIComponent(url.split('?')[0].split('/').pop() || 'notebook.solarscribe');
          if (live) cb({ name, bytes: new Uint8Array(await res.arrayBuffer()) });
        } catch {
          /* unreadable file */
        }
      };
      const handle = await App.addListener('appUrlOpen', (e) => void open(e.url));
      removeAndroid = () => void handle.remove();
      const launch = await App.getLaunchUrl();
      if (launch?.url) void open(launch.url);
      if (!live) removeAndroid();
    })();
  }
  return () => {
    live = false;
    removeAndroid?.();
  };
}
