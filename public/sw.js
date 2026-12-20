/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/* Solarscribe service worker: offline shell + safe runtime caching.
   VERSION and BUILD_ASSETS (the lines marked @build) are filled in at build time (see vite.config.ts), so every
   new build refreshes caches by itself. All URLs are relative to the worker's scope. */
const VERSION = 'dev'; // @build:version
const BUILD_ASSETS = []; // @build:assets
const SHELL = 'solarscribe-shell-' + VERSION;
const RUNTIME = 'solarscribe-runtime-' + VERSION;
const BASE = self.registration.scope;
const HOME = new URL('./', BASE).href;
const rel = (u) => new URL(u, BASE).href;

const PRECACHE = [
  './',
  'manifest.webmanifest',
  'pwa.js',
  'analytics.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon.ico',
  ...BUILD_ASSETS
].map(rel);

// Third-party static files that are safe to keep (fonts, pdf.js fallback, tesseract data).
// Handwriting recognition (inputtools.google.com) is POST and is never touched.
const CACHEABLE_HOSTS = [
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'tessdata.projectnaptha.com'
];

self.addEventListener('install', (event) => {
  // The large offline tools (PDF.js, Tesseract) are NOT downloaded here. The app fetches them
  // on demand ("Download offline tools") and they are stored by sameOriginRequest below.
  event.waitUntil(
    caches.open(SHELL)
      .then((c) => Promise.all(PRECACHE.map((u) =>
        fetch(u, { cache: 'reload' }).then((r) => {
          if (!r.ok) throw new Error('precache ' + r.status + ' ' + u);
          return c.put(u, r);
        })
      )))
      // If any core file failed, the install fails and the working older worker keeps running.
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith('solarscribe-') && k !== SHELL && k !== RUNTIME)
        .map((k) => caches.delete(k))))
      .then(pruneOldAssets)
      .then(() => self.clients.claim())
  );
});

// Remove cached build files (assets/index-*.js|css) that belong to older builds.
async function pruneOldAssets() {
  const keep = new Set(BUILD_ASSETS.map(rel));
  const prefix = rel('assets/');
  for (const name of [SHELL, RUNTIME]) {
    const cache = await caches.open(name);
    const reqs = await cache.keys();
    await Promise.all(reqs
      .filter((r) => r.url.startsWith(prefix) && !keep.has(r.url))
      .map((r) => cache.delete(r)));
  }
}

function isCacheable(res) {
  return res && (res.ok || res.type === 'opaque');
}

// Pages: network first (always the newest version online), cached copy offline.
function isStaticPage(req) {
  return /\/(about|help|privacy|welcome)\.html$/.test(new URL(req.url).pathname);
}

async function pageRequest(req) {
  const cache = await caches.open(SHELL);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    // About / Help / Privacy are separate pages: keep them under their own address, never as the app shell.
    if (res.ok) cache.put(isStaticPage(req) ? req : HOME, res.clone());
    return res;
  } catch (e) {
    return (isStaticPage(req) && (await cache.match(req))) || (await cache.match(HOME)) || (await cache.match(rel('index.html'))) ||
      new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

// Own static files (images, fonts, vendor tools): cached copy instantly, refreshed in the background.
async function sameOriginRequest(event, req) {
  const cache = await caches.open(RUNTIME);
  const hit = (await caches.match(req)) || null;
  const refresh = fetch(req).then((res) => {
    if (isCacheable(res)) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (hit) {
    event.waitUntil(refresh); // keep the worker alive until the background refresh finishes
    return hit;
  }
  return (await refresh) || new Response('', { status: 504 });
}

// Our own scripts and data: newest copy first, cached copy when offline or slow.
async function networkFirst(req) {
  const cache = await caches.open(RUNTIME);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return (await cache.match(req)) || (await caches.match(req)) || new Response('', { status: 504 });
  }
}

// Fonts / libraries: cache first, they are versioned and rarely change.
async function libraryRequest(req) {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(req.url, { ignoreVary: true });
  if (hit) return hit;
  try {
    let res;
    try {
      res = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' }));
    } catch (e) {
      res = await fetch(req);
    }
    if (isCacheable(res)) cache.put(req.url, res.clone());
    return res;
  } catch (e) {
    return new Response('', { status: 504 });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/_vercel/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(pageRequest(req));
  } else if (url.origin === self.location.origin) {
    const p = url.pathname;
    const fresh = !p.includes('/vendor/') && /\.(js|mjs|json|webmanifest)$/.test(p);
    event.respondWith(fresh ? networkFirst(req) : sameOriginRequest(event, req));
  } else if (CACHEABLE_HOSTS.includes(url.hostname)) {
    event.respondWith(libraryRequest(req));
  }
});
