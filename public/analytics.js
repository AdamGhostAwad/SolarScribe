/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/* Analytics loader.
   - Vercel Web Analytics (cookie-free page-visit counts) loads where the host provides it (404 elsewhere is harmless).
   - Google Analytics loads ONLY after the visitor says yes, and never when the browser
     sends Do Not Track or Global Privacy Control. Notes are never sent to either. */
(function () {
  // The desktop and Android apps send no analytics at all.
  if (/SolarscribeApp/.test(navigator.userAgent)) return;
  var GA_ID = 'G-YXKY0XKZEV';
  var KEY = 'solarscribe-analytics';

  function load(src, async) {
    var s = document.createElement('script');
    s.src = src;
    if (async) s.async = true; else s.defer = true;
    s.onerror = function () {};
    document.head.appendChild(s);
  }

  if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') load('/_vercel/insights/script.js', false);

  function startGA() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    load('https://www.googletagmanager.com/gtag/js?id=' + GA_ID, true);
  }

  var choice = null;
  try { choice = localStorage.getItem(KEY); } catch (e) {}
  var blocked = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  if (blocked || choice === 'no') return;
  if (choice === 'yes') { startGA(); return; }

  function ask() {
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', 'Analytics choice');
    d.tabIndex = -1;
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(' + (window.innerHeight < 700 ? '12px' : '108px') + ' + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;width:max-content;z-index:99998;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;max-width:min(92vw,520px);padding:12px 14px;border-radius:16px;background:rgba(28,28,30,.95);color:#fff;font:14px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    var t = document.createElement('span');
    t.textContent = 'Allow anonymous visit statistics? Your notes are never sent.';
    function btn(label, bg, color, val) {
      var b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'border:0;border-radius:10px;min-height:44px;padding:8px 14px;background:' + bg + ';color:' + color + ';font:inherit;font-weight:600;cursor:pointer';
      b.onclick = function () {
        try { localStorage.setItem(KEY, val); } catch (e) {}
        d.remove();
        document.removeEventListener('keydown', esc);
        if (val === 'yes') startGA();
      };
      return b;
    }
    var more = document.createElement('a');
    more.href = 'privacy.html';
    more.textContent = 'Details';
    more.style.cssText = 'color:#ffb27a;font-weight:600;text-decoration:underline';
    t.append(' ', more);
    d.append(t, btn('Allow', '#b95000', '#fff', 'yes'), btn('No thanks', 'transparent', '#aaa', 'no'));
    function esc(e) { if (e.key === 'Escape') { d.remove(); document.removeEventListener('keydown', esc); } }
    document.addEventListener('keydown', esc);
    document.body.appendChild(d);
  }
  // Show the question only once the app itself is on screen, never over the loading screen.
  function whenReady(fn) {
    var tries = 0;
    (function check() {
      if (document.getElementById('app') || ++tries > 60) setTimeout(fn, 800);
      else setTimeout(check, 250);
    })();
  }
  if (document.body) whenReady(ask);
  else document.addEventListener('DOMContentLoaded', function () { whenReady(ask); });
})();
