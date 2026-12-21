/* Solarscribe desktop shell: loads the built web app from local files, with no browser interface. */
const { app, BrowserWindow, Menu, protocol, net, session, shell, ipcMain, screen, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, 'app');
const UA = ` SolarscribeApp/${app.getVersion()}`;
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' data: blob: https://inputtools.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// Some Linux setups (AppImage on Ubuntu 24+) cannot use Chromium's sandbox helper from a mounted image.
if (process.platform === 'linux' && process.env.APPIMAGE) app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('ozone-platform-hint', 'auto'); // Wayland when available

// Black or blank windows on some Windows graphics drivers: after a GPU process crash the app restarts
// once with hardware acceleration off and remembers that. Start with --safe-graphics to force it.
const GPU_FLAG = path.join(app.getPath('userData'), 'software-rendering');
if (process.argv.includes('--safe-graphics') || fs.existsSync(GPU_FLAG)) app.disableHardwareAcceleration();
app.on('child-process-gone', (_e, d) => {
  if (d.type !== 'GPU' || app.isReady() === false || fs.existsSync(GPU_FLAG)) return;
  try {
    fs.writeFileSync(GPU_FLAG, String(Date.now()));
  } catch {
    return;
  }
  app.relaunch();
  app.exit(0);
});

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let rendererReady = false;
const pendingFiles = [];
const MAX_OPEN_BYTES = 400 * 1024 * 1024;

// A .solarscribe file double-clicked in the file manager (Windows/Linux pass it as an argument, macOS as an event)
const isNotebook = (p) => typeof p === 'string' && p.toLowerCase().endsWith('.solarscribe');
function openNotebookFile(p) {
  try {
    if (fs.statSync(p).size > MAX_OPEN_BYTES) return;
    const item = { name: path.basename(p), bytes: fs.readFileSync(p) };
    if (rendererReady && win && !win.isDestroyed()) win.webContents.send('open-file', item);
    else pendingFiles.push(item);
  } catch {
    /* unreadable file */
  }
}
// solarscribe://open#data=... links (a shared notebook that should open in this app, not in a browser)
const pendingLinks = [];
const linkHash = (u) => {
  try {
    if (typeof u !== 'string' || !u.toLowerCase().startsWith('solarscribe://')) return null;
    const h = new URL(u).hash;
    return /^#data=[A-Za-z0-9_-]+$/.test(h) ? h : null;
  } catch {
    return null;
  }
};
function openLink(u) {
  const h = linkHash(u);
  if (!h) return;
  if (rendererReady && win && !win.isDestroyed()) win.webContents.send('open-link', h);
  else pendingLinks.push(h);
}
ipcMain.on('renderer-ready', () => {
  rendererReady = true;
  while (pendingLinks.length && win && !win.isDestroyed()) win.webContents.send('open-link', pendingLinks.shift());
  while (pendingFiles.length && win && !win.isDestroyed()) win.webContents.send('open-file', pendingFiles.shift());
});
process.argv.slice(1).filter(isNotebook).forEach(openNotebookFile);
process.argv.slice(1).forEach(openLink);
app.on('open-url', (e, u) => {
  e.preventDefault();
  openLink(u);
});
app.on('open-file', (e, p) => {
  e.preventDefault();
  if (isNotebook(p)) openNotebookFile(p);
});
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    if (b && Number.isFinite(b.width) && Number.isFinite(b.height)) return b;
  } catch {
    /* first run */
  }
  return { width: 1280, height: 860, maximized: true };
}

/** A saved position is only reused while some screen still shows it (a docking station may be gone). */
function onAScreen(b) {
  if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) return false;
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 20 && b.y < a.y + a.height - 80;
  });
}

let loadRetries = 0;
let crashReloads = 0;

function createWindow() {
  const b = loadBounds();
  const placed = onAScreen(b);
  win = new BrowserWindow({
    width: Math.max(800, b.width),
    height: Math.max(600, b.height),
    ...(placed ? { x: b.x, y: b.y } : {}),
    minWidth: 720,
    minHeight: 520,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b0b0d' : '#f5f5f7',
    title: 'Solarscribe',
    autoHideMenuBar: true,
    fullscreen: !!b.fullscreen,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  win.webContents.setUserAgent(win.webContents.getUserAgent() + UA);
  win.once('ready-to-show', () => {
    if (b.maximized && !b.fullscreen) win.maximize();
    win.show();
  });
  // Never leave an invisible window if the page is slow to announce itself.
  setTimeout(() => win && !win.isDestroyed() && !win.isVisible() && win.show(), 6000);
  win.webContents.on('did-fail-load', (_e, code, _d, _u, isMain) => {
    if (isMain && code !== -3 && loadRetries++ < 3) setTimeout(() => win && !win.isDestroyed() && win.loadURL('app://solarscribe/index.html'), 800);
  });
  win.webContents.on('render-process-gone', () => {
    if (crashReloads++ < 3 && win && !win.isDestroyed()) win.webContents.reload();
  });
  const save = () => {
    if (!win || win.isDestroyed()) return;
    const bounds = win.getNormalBounds();
    try {
      fs.writeFileSync(stateFile(), JSON.stringify({ ...bounds, maximized: win.isMaximized(), fullscreen: win.isFullScreen() }));
    } catch {
      /* not critical */
    }
  };
  win.on('close', save);
  // F11 (and Ctrl+Cmd+F on macOS through the menu) toggles full screen
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://')) {
      e.preventDefault();
      if (/^https:\/\//.test(url)) shell.openExternal(url);
    }
  });
  rendererReady = false;
  win.webContents.on('did-start-navigation', (_e, _u, _inPlace, isMain) => {
    if (isMain) rendererReady = false; // the page reloads and announces itself again
  });
  win.loadURL('app://solarscribe/index.html');
}

function buildMenu() {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
      { role: 'windowMenu' },
    ])
  );
}

const RELEASES_URL = 'https://github.com/AdamGhostAwad/SolarScribe/releases/latest';

/** Checks GitHub for a newer release. Windows installer and Linux AppImage update themselves; the
 *  portable exe, the .deb and the unsigned macOS app cannot, so they get a "download" prompt instead. */
function startUpdater() {
  if (!app.isPackaged) return;
  try {
    const { dialog } = require('electron');
    const { autoUpdater } = require('electron-updater');
    const selfInstalls =
      (process.platform === 'win32' && !process.env.PORTABLE_EXECUTABLE_DIR) || (process.platform === 'linux' && !!process.env.APPIMAGE);
    autoUpdater.autoDownload = selfInstalls;
    autoUpdater.autoInstallOnAppQuit = selfInstalls;
    autoUpdater.on('error', () => {});
    autoUpdater.on('update-available', (info) => {
      if (selfInstalls) return;
      dialog
        .showMessageBox({ type: 'info', message: `Solarscribe ${info.version} is available`, detail: 'This copy cannot update itself. Download the new version from GitHub.', buttons: ['Download', 'Later'], defaultId: 0 })
        .then((r) => r.response === 0 && shell.openExternal(RELEASES_URL))
        .catch(() => {});
    });
    autoUpdater.on('update-downloaded', (info) => {
      dialog
        .showMessageBox({ type: 'info', message: `Solarscribe ${info.version} is ready`, detail: 'Restart to finish updating. Your notebooks are not affected.', buttons: ['Restart now', 'Later'], defaultId: 0 })
        .then((r) => r.response === 0 && autoUpdater.quitAndInstall())
        .catch(() => {});
    });
    setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 10000);
  } catch {
    /* updater unavailable: the app still works */
  }
}

app.whenReady().then(() => {
  try {
    app.setAsDefaultProtocolClient('solarscribe');
  } catch {
    /* not critical: links can still be opened by pasting them into the website */
  }
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || !path.extname(p)) p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    const headers = { ...details.responseHeaders };
    if (details.url.startsWith('app://')) headers['Content-Security-Policy'] = [CSP];
    cb({ responseHeaders: headers });
  });
  // Only what the app needs: full screen, clipboard and its own file pickers.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) =>
    cb(['fullscreen', 'clipboard-sanitized-write', 'clipboard-read', 'fileSystem'].includes(permission))
  );
  buildMenu();
  createWindow();
  startUpdater();
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow();
  });
});
app.on('second-instance', (_e, argv) => {
  argv.slice(1).filter(isNotebook).forEach(openNotebookFile);
  argv.slice(1).forEach(openLink);
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
