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

async function open(path = '/', { scheme = 'light', width = 1366, height = 768, mobile = false, keepConsent = false } = {}) {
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
  // The statistics question floats over the page; tests that draw dismiss it so it cannot cover the pen.
  if (!keepConsent && path === '/') {
    // It appears a moment after the page loads, so wait for it before closing it.
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'No thanks'), { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'No thanks')?.click());
    await sleep(150);
  }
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
      const { page } = await open(path, { scheme, keepConsent: true });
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

const px = (page, rule) => page.evaluate((r) => {
  const c = document.querySelector('canvas'); const g = c.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (new Function('r', 'g', 'b', 'a', 'return ' + r)(d[i], d[i + 1], d[i + 2], d[i + 3])) n++;
  return n;
}, rule);
const tap = (page, sel) => page.evaluate((q) => document.querySelector(q)?.click(), sel);
const scribble = async (page, x, y) => { await page.mouse.move(x, y); await page.mouse.down(); for (let i = 0; i < 24; i++) await page.mouse.move(x + i * 7, y + Math.sin(i / 3) * 25); await page.mouse.up(); };

test('phone toolbar: one slim scrolling row, every tool reachable, arrows show there is more', async () => {
  for (const [w, h] of [[393, 851], [360, 740]]) {
    const { page, errors } = await open('/', { width: w, height: h, mobile: true });
    const m = await page.evaluate(() => {
      const tb = document.getElementById('tb'); const row = document.getElementById('tb1');
      const labels = [...row.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.title);
      const inView = [...row.querySelectorAll('button[data-t]')].slice(0, 6).every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
      return { gap: innerHeight - tb.getBoundingClientRect().bottom, height: tb.getBoundingClientRect().height, scrolls: row.scrollWidth > row.clientWidth, labels, inView, arrow: !!document.querySelector('button[aria-label="Show more tools"]'), small: [...row.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 30).length };
    });
    assert.ok(m.height <= 52, `toolbar is ${m.height}px tall at ${w}px wide`);
    assert.ok(m.scrolls, 'the row should scroll sideways');
    assert.ok(m.arrow, 'no visible arrow showing that there are more tools');
    assert.ok(m.inView, 'the first six tools are not all visible');
    assert.ok(!m.labels.some((l) => l === 'Pen settings'), 'the separate pen settings button should not be on phones');
    assert.ok(m.gap >= 20, `the toolbar is only ${m.gap}px above the bottom edge`);
    assert.equal(m.small, 0, 'a toolbar button is too short to tap');
    for (const want of ['Select', 'Hand', 'Pen', 'Highlighter', 'Eraser', 'Text', 'Shapes', 'Laser pointer', 'Insert image', 'Group selected items', 'Change style of the selected items']) {
      assert.ok(m.labels.some((l) => l && l.startsWith(want)), `missing from the toolbar: ${want}`);
    }
    await page.evaluate(() => document.querySelector('button[aria-label="Show more tools"]').click());
    await sleep(600);
    assert.ok(await page.evaluate(() => document.getElementById('tb1').scrollLeft > 40), 'the arrow did not scroll the row');
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('phone: tapping the selected tool opens its settings; green is a preset and it draws green', async () => {
  const { page } = await open('/', { width: 393, height: 851, mobile: true });
  await tap(page, '[data-t="pen"]');
  await sleep(600);
  assert.ok(await page.$('#topt'), 'pen settings did not open');
  const names = await page.evaluate(() => [...document.querySelectorAll('#topt button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()));
  for (const want of ['Smooth ink', 'Classic', 'Pencil', 'Marker', 'Colour #3ed26b', 'Size 2', 'Size 4', 'Size 8', 'Add the current pen to favourites']) assert.ok(names.includes(want), `pen menu lacks: ${want}`);
  const text = await page.evaluate(() => document.getElementById('topt').innerText);
  for (const want of ['Favourite pens', 'Pen type', 'Thickness', 'Colour', 'Ink smoothing', 'Auto-shape', 'Palm rejection', 'Scribble to erase']) assert.ok(text.includes(want), `pen menu has no "${want}" section`);
  assert.ok(!/More settings/i.test(text), 'the pen menu should not send you to another settings screen');
  await tap(page, '#topt button[aria-label="Colour #3ed26b"]');
  await page.mouse.click(60, 140); // tap outside closes it
  await sleep(500);
  assert.equal(await page.$('#topt'), null, 'settings did not close');
  await scribble(page, 80, 330);
  await sleep(300);
  assert.ok((await px(page, 'g > 150 && r < 120 && b < 150')) > 150, 'no green ink was drawn');
  // eraser: the first tap only selects, the second opens its settings
  await tap(page, '[data-t="er"]'); await sleep(500);
  assert.equal(await page.$('#erp'), null, 'eraser settings opened on the first tap');
  await tap(page, '[data-t="er"]'); await sleep(600);
  assert.ok(await page.$('#erp'), 'eraser settings did not open on the second tap');
  await page.close();
});

test('laser pointer draws a smooth line that lasts a few seconds, then fades away, and is never saved', async () => {
  const { page } = await open('/', { width: 1100, height: 700 });
  await page.keyboard.press('8');
  await sleep(300);
  await scribble(page, 400, 450);
  const t0 = Date.now();
  const rule = 'r > 200 && g < 110 && b < 110';
  const samples = [];
  // Reading the canvas is slow on a build machine, so judge each reading by the time it was actually taken.
  while (Date.now() - t0 < 5600) {
    const n = await px(page, rule);
    samples.push([(Date.now() - t0) / 1000, n]);
    if (process.env.SHOT && samples.length === 1) await page.screenshot({ path: process.env.SHOT, clip: { x: 360, y: 380, width: 280, height: 140 } });
    await sleep(250);
  }
  const fresh = samples[0][1];
  assert.ok(fresh > 500, `laser line not drawn (${fresh})`);
  const inside = samples.filter(([t]) => t > 1.2 && t < 3.2);
  assert.ok(inside.length > 0 && inside.every(([, n]) => n > fresh * 0.1), `the laser line vanished too soon: ${JSON.stringify(samples)}`);
  const last = samples[samples.length - 1];
  assert.ok(last[0] > 5.2 && last[1] < fresh * 0.1, `laser line did not fade: ${JSON.stringify(samples)}`);
  const undoDisabled = await page.evaluate(() => document.querySelector('button[aria-label^="Undo"]')?.disabled ?? true);
  assert.ok(undoDisabled, 'the laser line was put into undo');
  await page.close();
});

test('Change style recolours the selected ink, and undo brings the old colour back', async () => {
  const { page } = await open('/', { width: 1100, height: 700 });
  await page.keyboard.press('3');
  await scribble(page, 400, 520);
  await sleep(1200);
  const redRule = 'r > 200 && g < 110 && b < 110';
  assert.equal(await px(page, redRule) < 400, true, 'there is already red on the page');
  await page.keyboard.press('1'); // select tool
  await page.mouse.move(380, 470); await page.mouse.down(); await page.mouse.move(620, 580, { steps: 6 }); await page.mouse.up();
  await sleep(800);
  await tap(page, 'button[aria-label="Change style of the selected items"]');
  await sleep(500);
  await tap(page, '#topt button[aria-label="Colour #ff5f4b"]');
  await sleep(300);
  const red = await px(page, 'r > 200 && g < 130 && b < 120');
  assert.ok(red > 300, `the selected stroke did not turn red (${red})`);
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  await sleep(400);
  const back = await px(page, 'r > 200 && g < 130 && b < 120');
  assert.ok(back < red * 0.3, `undo did not restore the colour (${red} -> ${back})`);
  await page.close();
});

test('desktop toolbar keeps the Group label, size dots and favourites', async () => {
  const { page } = await open('/', { width: 1366, height: 768 });
  const labels = await page.evaluate(() => [...document.getElementById('tb').querySelectorAll('button')].map((b) => (b.textContent.trim() || b.getAttribute('aria-label') || '')));
  for (const want of ['Group', 'Size 2', 'Favourite pen 1', 'Pen settings', 'Insert image']) assert.ok(labels.some((l) => l.startsWith(want)), `desktop toolbar lost: ${want}`);
  await page.close();
});

test('ink canvas: Windows big windows use the compatible canvas, smaller ones low latency, and drawing works in both', async () => {
  const { page } = await open('/', { width: 1920, height: 1080 });
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(900);
  assert.equal(await page.evaluate(() => document.querySelector('canvas').dataset.ll), '0', 'a large Windows window should use the compatible canvas');
  await page.setViewport({ width: 900, height: 700 });
  const state = () => page.evaluate(() => `${document.querySelector('canvas').dataset.ll} canvas=${document.querySelector('canvas').clientWidth}x${document.querySelector('canvas').clientHeight}`);
  await page.waitForFunction(() => document.querySelector('canvas').dataset.ll === '1', { timeout: 6000 }).catch(() => {});
  assert.ok((await state()).startsWith('1'), `a smaller Windows window should use low latency (${await state()})`);
  const before = await px(page, 'a > 200 && r < 60 && g < 60 && b < 60');
  await scribble(page, 420, 450);
  await sleep(300);
  assert.ok((await px(page, 'a > 200 && r < 60 && g < 60 && b < 60')) > before + 100, 'drawing did not work after the canvas switched');
  await page.setViewport({ width: 1920, height: 1080 });
  await page.waitForFunction(() => document.querySelector('canvas').dataset.ll === '0', { timeout: 6000 }).catch(() => {});
  assert.ok((await state()).startsWith('0'), `a large Windows window should use the compatible canvas again (${await state()})`);
  assert.ok((await px(page, 'a > 200 && r < 60 && g < 60 && b < 60')) > before + 100, 'the drawing disappeared when the canvas switched back');
  await page.close();
});

test('phone eraser menu fits the screen and Style waits for a selection, then opens by itself', async () => {
  for (const [w, h] of [[393, 851], [360, 740]]) {
    const { page } = await open('/', { width: w, height: h, mobile: true });
    await tap(page, '[data-t="er"]'); await sleep(400);
    await tap(page, '[data-t="er"]'); await sleep(700);
    const fit = await page.evaluate(() => { const e = document.getElementById('erp'); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: innerWidth }; });
    assert.ok(fit, `eraser menu did not open at ${w}px`);
    assert.ok(fit.l >= 0 && fit.r <= fit.w, `eraser menu is wider than the screen at ${w}px (${Math.round(fit.l)} to ${Math.round(fit.r)} of ${fit.w})`);
    await page.close();
  }
  const { page } = await open('/', { width: 1100, height: 700 });
  await scribble(page, 420, 520);
  await sleep(300);
  await page.keyboard.press('3');
  await tap(page, 'button[aria-label="Change style of the selected items"]'); // nothing selected yet
  await sleep(500);
  assert.equal(await page.$('#topt'), null, 'the style menu opened with nothing selected');
  await page.mouse.move(390, 470); await page.mouse.down(); await page.mouse.move(640, 580, { steps: 6 }); await page.mouse.up();
  await sleep(700);
  assert.ok(await page.$('#topt'), 'the style menu did not open after selecting');
  await page.close();
});
