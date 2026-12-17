/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/* Solarscribe PWA loader: registers the service worker and keeps the
   browser's install prompt available. Touches nothing in the app itself. */
(function () {
  // The font stylesheet starts as media=print so it never blocks the first paint; switch it on here
  // (an inline onload handler would be blocked by the Content-Security-Policy).
  var swap = document.querySelectorAll('link[data-swap]');
  for (var i = 0; i < swap.length; i++) swap[i].media = 'all';

  // The desktop and Android apps already contain every file, so they need no service worker.
  if (/SolarscribeApp/.test(navigator.userAgent)) {
    try {
      if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
    } catch (e) {}
    return;
  }
  if (!('serviceWorker' in navigator)) return;

  // Safety net: make sure the manifest is linked even if the tag is missing.
  if (!document.querySelector('link[rel="manifest"]')) {
    var l = document.createElement('link');
    l.rel = 'manifest';
    l.href = './manifest.webmanifest';
    document.head.appendChild(l);
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
  });


  // "New version ready" toast. The service worker takes over by itself; this only
  // offers a reload so nobody loses what they are drawing.
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; }
    if (document.getElementById('ss-upd')) return;
    var d = document.createElement('div');
    d.id = 'ss-upd';
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:99999;display:flex;gap:10px;align-items:center;padding:10px 12px 10px 16px;border-radius:16px;background:rgba(28,28,30,.95);color:#fff;font:14px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    var t = document.createElement('span'); t.textContent = 'A new version is ready';
    var r = document.createElement('button'); r.textContent = 'Reload';
    r.style.cssText = 'border:0;border-radius:10px;padding:7px 12px;background:#b95000;color:#fff;font:inherit;font-weight:600;cursor:pointer';
    r.onclick = function () { location.reload(); };
    var x = document.createElement('button'); x.textContent = 'Later';
    x.style.cssText = 'border:0;border-radius:10px;padding:7px 8px;background:transparent;color:#aaa;font:inherit;cursor:pointer';
    x.onclick = function () { d.remove(); };
    d.append(t, r, x); document.body.appendChild(d);
  });

  // Keep the install prompt so a custom "Install" button can use it later:
  //   window.solarscribeInstall && window.solarscribeInstall()
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    deferred = e;
  });
  window.solarscribeInstall = function () {
    if (!deferred) return Promise.resolve(false);
    deferred.prompt();
    return deferred.userChoice.then(function (r) {
      deferred = null;
      return r.outcome === 'accepted';
    });
  };
})();
