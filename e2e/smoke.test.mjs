// Browser smoke tests. Run: npm run build && npm run e2e   (set CHROME_PATH to a Chrome/Chromium binary)
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = 4199;
const BASE = `http://127.0.0.1:${PORT}`;
const axeSrc = fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
let server, browser;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  let executablePath = process.env.CHROME_PATH;
  let args = ['--no-sandbox'];
  if (!executablePath) {
    const { default: chromium } = await import('@sparticuz/chromium'); // optional, only for sandboxes without Chrome
    executablePath = await chromium.executablePath();
    args = [...chromium.args, '--no-sandbox'];
  }
  // Real Chrome only has the new headless mode; the bundled sandbox Chromium is a headless shell.
  return puppeteer.launch({ executablePath, args, headless: process.env.CHROME_PATH ? true : 'shell' });
}

before(async () => {
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ }
    await sleep(500);
  }
  browser = await launch();
  await browser.newPage(); // keeps the browser from having zero pages between tests, which can break the next newPage()
});
after(async () => { await browser?.close().catch(() => {}); server?.kill(); });

async function open(path = '/', { scheme = 'light', width = 1366, height = 768, mobile = false } = {}) {
  if (!browser.connected) browser = await launch(); // a crashed browser must not fail the tests after it
  let page;
  for (let i = 0; i < 3 && !page; i++) {
    try { page = await browser.newPage(); } catch (e) { if (i === 2) throw e; await sleep(700); }
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await page.goto(BASE + path, { waitUntil: 'networkidle0' });
  await sleep(800);
  return { page, errors };
}
const stroke = async (page) => {
  await page.mouse.move(600, 320); await page.mouse.down();
  for (let i = 0; i < 25; i++) await page.mouse.move(600 + i * 8, 320 + Math.sin(i / 2) * 30);
  await page.mouse.up();
};

test('app starts without errors in light and dark, at laptop and phone sizes', async () => {
  for (const [scheme, w, h] of [['light', 1366, 768], ['dark', 1366, 768], ['light', 393, 851], ['dark', 412, 915]]) {
    const { page, errors } = await open('/', { scheme, width: w, height: h });
    assert.ok(await page.$('#app'), `app root missing (${scheme} ${w}x${h})`);
    assert.deepEqual(errors, [], `console errors (${scheme} ${w}x${h})`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    assert.equal(overflow, false, `page scrolls sideways at ${w}x${h}`);
    await page.close();
  }
});

test('drawing is saved and survives a reload', async () => {
  const { page } = await open('/');
  const before = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  await stroke(page);
  await sleep(1800);
  const drawn = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  assert.notEqual(drawn, before, 'stroke did not change the canvas');
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(1200);
  const after = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  // Real Chrome can antialias a pixel or two differently after a reload, so compare pixels, not bytes.
  const diff = await page.evaluate(async (a, b) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    const px = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const [d1, d2] = [px(x), px(y)];
    let n = 0;
    for (let i = 0; i < d1.length; i += 4) if (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2]) > 60) n++;
    return n / (d1.length / 4);
  }, drawn, after);
  assert.ok(diff < 0.002, `the stroke was not restored after reload (${(diff * 100).toFixed(2)}% of pixels differ)`);
  await page.close();
});

test('the app shell reloads while offline (service worker)', async () => {
  const { page } = await open('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await sleep(1500);
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1500);
  assert.ok(await page.$('#app'), 'offline reload did not show the app');
  await page.setOfflineMode(false);
  await page.close();
});

test('menus: QR, sync and desktop-link items exist; safe mode and landing page load', async () => {
  const { page } = await open('/');
  const labels = await page.evaluate(async () => {
    document.querySelector('button[aria-label*="xport" i]')?.click();
    await new Promise((r) => setTimeout(r, 600));
    return [...document.querySelectorAll('button')].map((b) => b.textContent.trim());
  });
  for (const want of ['Share notebook as QR code', 'Sync notebooks with a folder', 'Copy link for the desktop app']) {
    assert.ok(labels.some((l) => l.startsWith(want)), `missing menu item: ${want}`);
  }
  await page.close();
  const safe = await open('/?safe=1');
  assert.equal(await safe.page.evaluate(() => document.documentElement.dataset.safe), '1');
  await safe.page.close();
  const w = await open('/welcome.html');
  assert.match(await w.page.title(), /Solarscribe/);
  assert.deepEqual(w.errors, []);
  await w.page.close();
});

test('keyboard: Tab moves through controls and every focus is visible', async () => {
  const { page } = await open('/');
  const seen = new Set();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    await sleep(320); // the ring fades in over 0.22 s
    const info = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none');
      return { id: e.tagName + (e.getAttribute('aria-label') || e.textContent || '').slice(0, 30), visible };
    });
    if (info) { seen.add(info.id); assert.ok(info.visible, `no visible focus ring on ${info.id}`); }
  }
  assert.ok(seen.size >= 10, `Tab reached only ${seen.size} distinct controls`);
  await page.close();
});

test('accessibility (axe, WCAG 2 A/AA) has no violations on any page', async () => {
  for (const scheme of ['light', 'dark']) {
    for (const path of ['/', '/welcome.html', '/help.html', '/privacy.html', '/about.html']) {
      const { page } = await open(path, { scheme });
      await page.evaluate(axeSrc);
      const bad = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`));
      assert.deepEqual(bad, [], `${path} (${scheme})`);
      await page.close();
    }
  }
});

test('Windows contrast themes: colour swatches stay visible', async () => {
  if (!browser.connected) browser = await launch();
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await sleep(800);
  const swatches = await page.evaluate(() => [...document.querySelectorAll('button[style*="background"]')].map((b) => getComputedStyle(b).forcedColorAdjust));
  assert.ok(swatches.length >= 5, 'no colour swatches found');
  assert.ok(swatches.every((v) => v === 'none'), 'a swatch is being recoloured by the contrast theme');
  await page.close();
});

test('phone toolbar: slim, nothing hidden behind a sideways scroll, green present', async () => {
  for (const [w, h] of [[393, 851], [360, 740]]) {
    const { page } = await open('/', { width: w, height: h, mobile: true });
    const m = await page.evaluate(() => {
      const tb = document.getElementById('tb');
      const btns = [...tb.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0);
      const label = (b) => b.getAttribute('aria-label') || b.title || '';
      return {
        height: tb.getBoundingClientRect().height,
        scrolls: ['tb1', 'tb2scroll'].some((id) => { const e = document.getElementById(id); return e.scrollWidth > e.clientWidth + 1; }),
        offscreen: btns.filter((b) => { const r = b.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(label),
        small: btns.filter((b) => { const r = b.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).map(label),
        has: ['Insert image', 'Group selected items', 'Pen settings', 'Size 2', 'Size 4', 'Size 8', 'Colour #3ed26b'].filter((k) => !btns.some((b) => label(b).startsWith(k))),
      };
    });
    assert.ok(m.height <= 72, `toolbar is ${m.height}px tall at ${w}px wide`);
    assert.equal(m.scrolls, false, `toolbar scrolls sideways at ${w}px wide`);
    assert.deepEqual(m.offscreen, [], `controls off screen at ${w}px wide`);
    assert.deepEqual(m.small, [], `touch targets under 24px at ${w}px wide`);
    assert.deepEqual(m.has, [], `missing from the visible toolbar at ${w}px wide`);
    await page.close();
  }
});

test('desktop toolbar keeps the Group label, size dots and favourites', async () => {
  const { page } = await open('/', { width: 1366, height: 768 });
  const labels = await page.evaluate(() => [...document.getElementById('tb').querySelectorAll('button')].map((b) => (b.textContent.trim() || b.getAttribute('aria-label') || '')));
  for (const want of ['Group', 'Size 2', 'Favourite pen 1', 'Pen settings', 'Insert image']) assert.ok(labels.some((l) => l.startsWith(want)), `desktop toolbar lost: ${want}`);
  await page.close();
});

test('phone: favourite pens are in the pen settings panel', async () => {
  const { page } = await open('/', { width: 393, height: 851, mobile: true });
  await page.click('#pst');
  await sleep(700);
  const favs = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => (b.getAttribute('aria-label') || '').startsWith('Favourite pen') && b.getBoundingClientRect().width > 0).length);
  assert.equal(favs, 4);
  await page.close();
});
