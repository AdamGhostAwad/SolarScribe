/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatedPresence } from './components/AnimatedPresence';
import { PageRail } from './components/PageRail';
import {
  BackgroundPanel,
  ColorWheelModal,
  CommandPalette,
  ContextMenu,
  PenSettingsPanel,
  PopMenu,
  PopMenuSection,
  ShortcutsModal,
} from './components/Popovers';
import { Sidebar } from './components/Sidebar';
import { TextEditorOverlay } from './components/TextEditorOverlay';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import {
  ActiveTool,
  CanvasItem,
  CommandEntry,
  FontKey,
  ImageItem,
  Notebook,
  NotebookPage,
  PageBackground,
  Prefs,
  ShapeItem,
  ShapeKind,
  SolarscribeState,
  StrokeItem,
  StrokePoint,
  TextItem,
  ToolId,
} from './types/solarscribe';
import { buildPdfBlob, drawScene, pdfSheetHeight, renderPageForExport } from './utils/canvasRenderer';
import {
  bb,
  classifyStrokeToShape,
  eraseMask,
  eraseShape,
  eraseStroke,
  findScribbledItems,
  hit,
  pickItem,
  shiftItem,
  toWorld,
  ubb,
  zoomViewAt,
} from './utils/geometry';
import { SSMotion } from './utils/motion';
import { shortcutKey } from './utils/keys';
import { SnapshotPool } from './utils/snapshots';
import { Library } from './components/Library';
import { createIntroNotebooks, createSeedState } from './utils/introNotebooks';
import { isAndroidApp, onOpenedFile, shareBlob, shareText } from './platform/native';
import { packSolarscribe, SOLARSCRIBE_EXT, SOLARSCRIBE_MIME, unpackSolarscribe } from './utils/solarscribeFile';
import { appLinkFromShareLink, linkToNotebook, notebookToLink, sharedDataFromHash } from './utils/shareLink';
import { importPdfFile, recognizeHandwriting, recogDebug, resolveRecogLang } from './utils/recognition';
import { autoWarmOffline, warmOffline } from './utils/offline';
import { checkAppUpdate } from './utils/updateCheck';
import { QrDialog } from './components/QrDialog';
import { LaserStroke, pruneLasers, setLaserLife } from './utils/laser';
import { inkLowLatency } from './utils/safeMode';
import { SYNC_KEY, SyncResult, hashBook, loadMemo, saveMemo, syncFolder } from './utils/folderSync';
import { fitsInQr, qrMatrix, qrSvg } from './utils/qr';
import { inChristmasSeason, toggleChristmas, useXmas } from './utils/christmas';
import { newVisitTime, rollVisit } from './utils/visitTime';
import {
  cleanBook,
  initPages,
  loadPrefs,
  mkNotebook,
  savePrefs,
  ssStore,
  TRASH_MAX,
  uid,
} from './utils/storage';
import {
  AppTheme,
  appAccent,
  applyCanvasThemeVars,
  canUseSolarDarkAppearance,
  canUseSolarAppearance,
  darkBg,
  flipBgs,
  getPlatformShortcuts,
  isDarkAppTheme,
  isShapeTool,
  SHAPES,
  SIZES,
  TOOLS,
} from './utils/theme';

const { isMac, zm, kk, isMod } = getPlatformShortcuts();

function fmtDuration(ms: number): string {
  const m = Math.floor(ms / 60000);
  const h = Math.floor(m / 60);
  if (ms < 60000) return '<1 min';
  return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

function downloadBlob(blob: Blob, filename: string): void {
  if (isAndroidApp()) {
    void shareBlob(blob, filename).catch(() => undefined);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function getInitialTheme(): AppTheme {
  try {
    const saved = localStorage.getItem('solarscribe-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'solar' || saved === 'solar-dark') return saved;
  } catch {
    // ignore
  }
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<AppTheme>(getInitialTheme);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [state, setState] = useState<SolarscribeState>(() => createSeedState(zm, kk('K')));
  const [hydrated, setHydrated] = useState(false);
  // Nothing may be saved until the stored notes have been read, or the demo notebooks could replace them.
  const hydratedRef = useRef(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [saveRev, setSaveRev] = useState(0);

  const [tool, setTool] = useState<ActiveTool>('pen');
  const [lastShape, setLastShape] = useState<ShapeKind>('rect');
  const [color, setColor] = useState<string>('ink');
  const [size, setSize] = useState<number>(4);

  const [isOverlay, setIsOverlay] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 1024 : true
  );
  const [thumbsOpen, setThumbsOpen] = useState(() => {
    try {
      return localStorage.getItem('solarscribe-thumbs') === '1';
    } catch {
      return false;
    }
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Panels / modals
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [bgPanelOpen, setBgPanelOpen] = useState(false);
  const [penSettingsOpen, setPenSettingsOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [copyPageOpen, setCopyPageOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [colorWheelMode, setColorWheelMode] = useState<'ink' | 'bg' | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    item: CanvasItem | null;
    world: [number, number];
  } | null>(null);
  const [editingText, setEditingText] = useState<{ item: TextItem; isNew: boolean } | null>(null);

  const [statusText, setStatusText] = useState('Saved on this device');
  const [footerMsg, setFooterMsg] = useState(`Saved locally · ${kk('K')}`);
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const [timeTick, setTimeTick] = useState(0);

  // Undo / Redo stacks (JSON snapshots per active page)
  const snapPool = useRef(new SnapshotPool()).current;
  const undoRef = useRef<string[]>([]);
  const redoRef = useRef<string[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  // Mutable canvas interaction refs for zero-lag 60/120Hz drawing
  const stateRef = useRef(state);
  stateRef.current = state;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const colorRef = useRef(color);
  colorRef.current = color;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const returnToSolarAfterDarkRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const dirtyRef = useRef(true);
  const saveTimerRef = useRef<number | null>(null);
  const msgTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const selRef = useRef<CanvasItem | null>(null);
  const laserRef = useRef<LaserStroke[]>([]);
  const selectedItemsRef = useRef<CanvasItem[]>([]);
  const clipRef = useRef<CanvasItem[] | null>(null);

  // Active pointer interaction refs
  const pointersRef = useRef<Map<number, [number, number]>>(new Map());
  const modeRef = useRef<
    0 | 'draw' | 'pan' | 'pinch' | 'erase' | 'move' | 'resize' | 'marquee' | 'text' | 'snapped' | 'laser'
  >(0);
  const curStrokeOrShapeRef = useRef<StrokeItem | ShapeItem | null>(null);
  const pinchRef = useRef<{ x: number; y: number; d: number } | null>(null);
  const lastWorldRef = useRef<[number, number]>([0, 0]);
  const pendTextRef = useRef<[number, number] | null>(null);
  const marqueeRef = useRef<[number, number, number, number] | null>(null);
  const resizeStartRef = useRef<{ w: number; h: number; x: number; y: number; aspect: number } | null>(null);
  const eLastRef = useRef<[number, number] | null>(null);
  const eHoverRef = useRef<[number, number] | null>(null);
  const eTouchRef = useRef<Set<CanvasItem>>(new Set());
  const barrelEraseRef = useRef(false);
  const spaceHeldRef = useRef(false);
  const lastPenRef = useRef(-1e9);
  const predRef = useRef<{ item: StrokeItem; pts: StrokePoint[] } | null>(null);
  const touchDrawRef = useRef<StrokeItem | null>(null);
  const touchRedoRef = useRef<string[] | null>(null);
  const gestureRef = useRef<{ t: number; max: number; moved: boolean; start: Map<number, [number, number]> } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const autoConvertQueueRef = useRef<StrokeItem[]>([]);
  const autoConvertTimerRef = useRef<number | null>(null);
  const curFontRef = useRef<FontKey>('sans');
  const curFontSizeRef = useRef<number>(24);

  // Derived active book & page
  const activeBook = useMemo(
    () => state.books.find((b) => b.id === state.cur) || state.books[0],
    [state]
  );
  const activePageIdx = Math.max(0, Math.min(activeBook.activePage || 0, activeBook.pages.length - 1));
  const activePage: NotebookPage = activeBook.pages[activePageIdx];

  const requestDraw = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  const showToast = useCallback((message: string, actionLabel?: string, onAction?: () => void, ms = 5500) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, actionLabel, onAction });
    if (ms > 0) {
      toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
    }
  }, []);

  const flashStatus = useCallback((text: string) => {
    setStatusText(text);
    if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
    msgTimerRef.current = window.setTimeout(() => {
      setStatusText('Saved on this device');
    }, 2600);
  }, []);

  // Load persisted data from IndexedDB / localStorage on mount
  useEffect(() => {
    autoWarmOffline();
    const t = window.setTimeout(() => {
      void checkAppUpdate().then((u) => {
        if (u) showToast(`Solarscribe ${u.version} is available`, 'Download', () => window.open(u.url, '_blank'), 15000);
      });
    }, 8000);
    return () => window.clearTimeout(t);
  }, [showToast]);

  useEffect(() => {
    let alive = true;
    ssStore.onStale = () => {
      showToast('Solarscribe is open in another tab. Reload to keep saving.', 'Reload', () => location.reload(), 0);
    };
    ssStore.load().then((loaded) => {
      if (!alive) return;
      if (loaded && loaded.books.length) {
        loaded.books.forEach(initPages);
        loaded.books.forEach(rollVisit); // a new app visit starts: last visit moves to "Last", this visit starts at 0
        setState(loaded);
      }
      hydratedRef.current = true;
      void ssStore.restoreFolder();
      if (ssStore.loadFailed) {
        setStatusText('Could not read saved notes');
        showToast('Your saved notes could not be read, so nothing was changed. Reload to try again.', 'Reload', () => location.reload(), 0);
      }
      setHydrated(true);
      dirtyRef.current = true;
    });
    return () => {
      alive = false;
    };
  }, [showToast]);

  // Apply root theme & canvas background CSS variables
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('solarscribe-theme', theme);
    } catch {
      // ignore
    }
    const bgColor = activePage.bg?.c || 'auto';
    applyCanvasThemeVars(bgColor, isDarkAppTheme(theme));
    dirtyRef.current = true;
  }, [theme, activePage.bg?.c]);

  // Responsive layout listener
  const prevOverlayRef = useRef(isOverlay);
  useEffect(() => {
    const onResize = () => {
      const ov =
        window.innerWidth <= 1024 ||
        window.matchMedia('(orientation:landscape) and (max-height:600px) and (pointer:coarse)').matches;
      setIsOverlay(ov);
      if (ov && !prevOverlayRef.current) {
        setSidebarOpen(false);
      }
      prevOverlayRef.current = ov;
      dirtyRef.current = true;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(!!document.fullscreenElement);
      dirtyRef.current = true;
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Preload canvas fonts
  useEffect(() => {
    if (document.fonts?.addEventListener) {
      const onDone = () => {
        dirtyRef.current = true;
      };
      document.fonts.addEventListener('loadingdone', onDone);
      return () => document.fonts.removeEventListener('loadingdone', onDone);
    }
  }, []);

  // Session time tracker + storage quota hint
  useEffect(() => {
    let ticks = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
      if (b) {
        const rec = b.time || (b.time = newVisitTime());
        rec.total += 1000;
        rec.cur += 1000;
      }
      // The clock only shows minutes, so re-rendering the whole app every second is wasted work.
      if (++ticks % 15 === 1) setTimeTick((t) => (t + 1) % 100000);
      const n = ssStore.ratio;
      const d = ssStore.backupDays();
      if (n > 0.8) {
        setFooterMsg(`Storage ${Math.round(n * 100)}% full · Back up soon`);
      } else if (ssStore.folder && !ssStore.folderOk) {
        setFooterMsg('Folder backup paused · Export menu');
      } else if (d >= 14) {
        setFooterMsg(`Not backed up for ${d} days · Export menu`);
      } else {
        setFooterMsg(`Saved locally · ${kk('K')}`);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const persistNow = useCallback(async () => {
    if (!hydratedRef.current) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (ssStore.checkStale()) {
      setStatusText('Open in another tab');
      return;
    }
    try {
      await ssStore.save(JSON.stringify(stateRef.current));
      setSaveRev((n) => n + 1);
      if (!saveTimerRef.current) setStatusText('Saved on this device');
    } catch {
      setStatusText(ssStore.stale ? 'Open in another tab' : ssStore.loadFailed ? 'Could not read saved notes' : 'Could not save');
    }
  }, []);

  const scheduleSave = useCallback(
    (forceRender = false) => {
      dirtyRef.current = true;
      if (forceRender) {
        setState((prev) => ({ ...prev, books: [...prev.books] }));
      }
      setStatusText('Saving…');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        persistNow();
      }, 400);
    },
    [persistNow]
  );

  // Flush on page hide
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') persistNow();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', persistNow);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', persistNow);
    };
  }, [persistNow]);

  // Undo / Redo helpers
  const getActiveMutators = useCallback(() => {
    const b = stateRef.current.books.find((x) => x.id === stateRef.current.cur) || stateRef.current.books[0];
    const idx = Math.max(0, Math.min(b.activePage || 0, b.pages.length - 1));
    return { book: b, page: b.pages[idx], pageIndex: idx };
  }, []);

  const pushUndoSnapshot = useCallback(() => {
    const { page } = getActiveMutators();
    undoRef.current.push(snapPool.snap(page.items));
    // Cap by count and by total size: snapshots of pages with images can be very large.
    let total = undoRef.current.reduce((n, x) => n + x.length, 0);
    while (undoRef.current.length > 1 && (undoRef.current.length > 100 || total > 40_000_000)) {
      total -= undoRef.current.shift()!.length;
    }
    redoRef.current = [];
    if (snapPool.size > 24) snapPool.prune(undoRef.current);
    setUndoCount(undoRef.current.length);
    setRedoCount(0);
  }, [getActiveMutators, snapPool]);

  const clearSelection = useCallback(() => {
    selRef.current = null;
    selectedItemsRef.current = [];
    dirtyRef.current = true;
  }, []);

  const doUndo = useCallback(() => {
    if (!undoRef.current.length) return;
    const { page } = getActiveMutators();
    redoRef.current.push(snapPool.snap(page.items));
    if (redoRef.current.length > 100) redoRef.current.shift();
    page.items = snapPool.restore(undoRef.current.pop()!);
    setUndoCount(undoRef.current.length);
    setRedoCount(redoRef.current.length);
    clearSelection();
    scheduleSave(true);
  }, [clearSelection, getActiveMutators, scheduleSave, snapPool]);

  const doRedo = useCallback(() => {
    if (!redoRef.current.length) return;
    const { page } = getActiveMutators();
    undoRef.current.push(snapPool.snap(page.items));
    page.items = snapPool.restore(redoRef.current.pop()!);
    setUndoCount(undoRef.current.length);
    setRedoCount(redoRef.current.length);
    clearSelection();
    scheduleSave(true);
  }, [clearSelection, getActiveMutators, scheduleSave, snapPool]);

  // Redraw once when the Christmas theme is switched, so canvas colours (selection accent) follow it.
  const xmasOn = useXmas();
  useEffect(() => {
    dirtyRef.current = true;
  }, [xmasOn]);

  // High-DPI Canvas Resize & Animation Loop
  useEffect(() => {
    let rafId = 0;
    const syncCanvasSize = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const d = window.devicePixelRatio || 1;
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (w > 0 && h > 0 && (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d))) {
        cv.width = Math.round(w * d);
        cv.height = Math.round(h * d);
        dirtyRef.current = true;
      }
    };

    const ro = new ResizeObserver(syncCanvasSize);
    if (canvasRef.current) ro.observe(canvasRef.current);

    const frame = () => {
      syncCanvasSize();
      // While a laser line is fading the scene is redrawn every frame; the last redraw clears it.
      if (laserRef.current.length) {
        pruneLasers(laserRef.current, performance.now());
        dirtyRef.current = true;
      }
      if (dirtyRef.current && canvasRef.current) {
        dirtyRef.current = false;
        const { book, page } = getActiveMutators();
        const erRadius = Math.max(3, Math.min(80, prefsRef.current.es || 10)) / page.view.z;
        const erCursor =
          modeRef.current === 'erase' ? eLastRef.current : toolRef.current === 'er' ? eHoverRef.current : null;
        try {
          drawScene({
            canvas: canvasRef.current,
            book,
            page,
            systemDark: isDarkAppTheme(themeRef.current),
            accentColor: appAccent(themeRef.current),
            selectedItems: selectedItemsRef.current,
            livePred: predRef.current,
            lasers: laserRef.current,
            primarySelection: selRef.current,
            eraserCursor: erCursor,
            eraserRadius: erRadius,
            marqueeRect: marqueeRef.current,
            activeTool: toolRef.current,
            onAsyncLoad: () => {
              dirtyRef.current = true;
            },
          });
        } catch {
          // one bad item must never stop the redraw loop
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [getActiveMutators]);

  // Tool & Color actions
  // Which tool's settings are open. On phones, tapping the tool that is already selected opens them.
  // Low-latency ink canvas: chosen by window size on Windows (see inkLowLatency). Changing it replaces the canvas element.
  const [ll, setLl] = useState(() => inkLowLatency(loadPrefs().ll, window.innerWidth, window.innerHeight, null));
  useEffect(() => {
    const check = () => {
      const cv = canvasRef.current;
      if (!cv || modeRef.current) return; // never swap the canvas in the middle of a stroke
      setLl((cur) => inkLowLatency(prefs.ll, cv.clientWidth, cv.clientHeight, cur));
    };
    check();
    // The canvas's own size is the truth: observe it (it fires after layout), and keep the window event as a backup.
    const cv = canvasRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && cv ? new ResizeObserver(check) : null;
    if (ro && cv) ro.observe(cv);
    window.addEventListener('resize', check);
    // The canvas may not exist yet when this runs (the app shows a loading state first), and window events can
    // arrive before layout, so also re-check twice a second; it only reads two sizes.
    const iv = window.setInterval(check, 500);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', check);
      window.clearInterval(iv);
    };
  }, [prefs.ll, ll]);
  const stylePendingRef = useRef(false);
  const [toolMenu, setToolMenu] = useState<string | null>(null);
  useEffect(() => setLaserLife((prefs.lt || 4) * 1000), [prefs.lt]);
  const closeToolMenu = useCallback(() => setToolMenu(null), []);
  const selectTool = useCallback(
    (t: ToolId) => {
      if (t === 'shape') {
        setToolMenu(null);
        setTool(lastShape);
        setShapeMenuOpen((o) => !o);
        clearSelection();
        return;
      }
      if (matchMedia('(max-width: 767px)').matches && toolRef.current === t && ['pen', 'hl', 'tx', 'laser', 'er'].includes(t)) {
        setShapeMenuOpen(false);
        setToolMenu((m) => (m === t ? null : t));
        return;
      }
      stylePendingRef.current = false;
      setToolMenu(null);
      setShapeMenuOpen(false);
      setTool(t);
      clearSelection();
    },
    [clearSelection, lastShape]
  );

  // Change style: recolour, resize or change the pen type of the selected items (one undo step per change).
  const [styleTick, setStyleTick] = useState(0);
  const restyle = useCallback(
    (patch: { c?: string; w?: number; b?: string }) => {
      const items = selectedItemsRef.current.length ? selectedItemsRef.current : selRef.current ? [selRef.current] : [];
      if (!items.length) return;
      pushUndoSnapshot();
      for (const it of items) {
        if (it.t === 's') {
          if (patch.c) it.c = patch.c;
          if (patch.w) it.w = patch.w;
          if (patch.b === 'fn' || patch.b === 'pc' || patch.b === 'mk') it.b = patch.b;
        } else if (it.t === 'h') {
          if (patch.c) it.c = patch.c;
          if (patch.w) it.w = patch.w;
        } else if (it.t === 't') {
          if (patch.c) it.c = patch.c;
        }
      }
      dirtyRef.current = true;
      scheduleSave(true);
      setStyleTick((n) => n + 1);
    },
    [pushUndoSnapshot, scheduleSave]
  );
  const changeStyle = useCallback(() => {
    const has = selectedItemsRef.current.length > 0 || !!selRef.current;
    if (!has) {
      stylePendingRef.current = true;
      setToolMenu(null);
      setTool('sel');
      showToast('Style changes ink you have selected. Drag a box around the ink you want to change, and the style menu opens.', undefined, undefined, 6000);
      return;
    }
    setShapeMenuOpen(false);
    setToolMenu((m) => (m === 'style' ? null : 'style'));
  }, [showToast]);
  const styleBase = useMemo(() => {
    const it = selectedItemsRef.current[0] || selRef.current;
    if (!it || (it.t !== 's' && it.t !== 'h' && it.t !== 't')) return null;
    return { c: it.c, w: it.t === 't' ? sizeRef.current : it.w, b: it.t === 's' && it.b ? it.b : 'fn' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolMenu, styleTick]);

  const selectShape = useCallback(
    (k: ShapeKind) => {
      setLastShape(k);
      setTool(k);
      setShapeMenuOpen(false);
      clearSelection();
    },
    [clearSelection]
  );

  const selectColor = useCallback(
    (c: string) => {
      setColor(c);
      if (selRef.current) {
        pushUndoSnapshot();
        const list = selectedItemsRef.current.length ? selectedItemsRef.current : [selRef.current];
        list.forEach((it) => {
          if (it.t !== 'img') it.c = c;
        });
        scheduleSave(true);
      }
    },
    [pushUndoSnapshot, scheduleSave]
  );

  // Zoom & Fit helpers (smooth GSAP camera glide)
  const animateViewTo = useCallback(
    (page: NotebookPage, target: { x: number; y: number; z: number }) => {
      SSMotion.animateCamera(page.view, target, () => {
        dirtyRef.current = true;
        const zEl = document.getElementById('pgzoomlevel');
        if (zEl) zEl.textContent = `${Math.round(page.view.z * 100)}%`;
      });
      window.setTimeout(() => scheduleSave(true), 330);
    },
    [scheduleSave]
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const r = cv.getBoundingClientRect();
      const { page } = getActiveMutators();
      const target = zoomViewAt(page.view, r.left + r.width / 2, r.top + r.height / 2, r.left, r.top, factor);
      animateViewTo(page, target);
    },
    [animateViewTo, getActiveMutators]
  );

  const resetZoom = useCallback(() => {
    const cv = canvasRef.current;
    const { page } = getActiveMutators();
    if (!cv) {
      animateViewTo(page, { ...page.view, z: 1 });
      return;
    }
    const r = cv.getBoundingClientRect();
    const target = zoomViewAt(
      page.view,
      r.left + r.width / 2,
      r.top + r.height / 2,
      r.left,
      r.top,
      1 / (page.view.z || 1)
    );
    animateViewTo(page, { ...target, z: 1 });
  }, [animateViewTo, getActiveMutators]);

  const fitView = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const { book, page } = getActiveMutators();
    const w = cv.clientWidth || 800;
    const h = cv.clientHeight || 600;
    let target = { x: 96, y: 128, z: 1 };
    if (page.pdfImage) {
      const sheetH = pdfSheetHeight(book.id, page);
      const z = Math.max(0.12, Math.min(1, (w - 88) / 816, (h - 96) / sheetH));
      target = {
        z,
        x: Math.max(12, (w - 60 - 816 * z) / 2),
        y: Math.max(12, (h - sheetH * z) / 2),
      };
    } else if (page.items.length) {
      const u = ubb(page.items);
      const bw = Math.max(40, u[2] - u[0]);
      const bh = Math.max(40, u[3] - u[1]);
      const z = Math.max(0.12, Math.min(2, Math.min((w - 140) / bw, (h - 160) / bh)));
      target = {
        z,
        x: (w - (u[0] + u[2]) * z) / 2,
        y: (h - (u[1] + u[3]) * z) / 2,
      };
    }
    animateViewTo(page, target);
  }, [animateViewTo, getActiveMutators]);

  // Notebook & Page operations
  const selectBook = useCallback(
    (id: string) => {
      if (stateRef.current.cur === id) return;
      SSMotion.cancelCamera();
      undoRef.current = [];
      redoRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      clearSelection();
      setState((prev) => ({ ...prev, cur: id }));
      dirtyRef.current = true;
      SSMotion.pageTurn(canvasRef.current, 1);
      scheduleSave(false);
    },
    [clearSelection, scheduleSave]
  );

  const createNewBook = useCallback(() => {
    const b = mkNotebook('Untitled');
    b.pages[0].view = { x: 96, y: 128, z: 1 };
    undoRef.current = [];
    redoRef.current = [];
    setUndoCount(0);
    setRedoCount(0);
    clearSelection();
    setState((prev) => ({ ...prev, books: [b, ...prev.books], cur: b.id }));
    scheduleSave(false);
    window.setTimeout(() => {
      const inp = document.getElementById('nm') as HTMLInputElement | null;
      inp?.focus();
      inp?.select();
    }, 30);
  }, [clearSelection, scheduleSave]);

  // Manifest shortcut: /?action=new opens a fresh notebook once the saved data has loaded.
  useEffect(() => {
    if (!hydrated) return;
    try {
      const u = new URL(location.href);
      if (u.searchParams.get('action') === 'new') {
        u.searchParams.delete('action');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
        createNewBook();
      }
    } catch {
      // ignore
    }
  }, [hydrated, createNewBook]);

  const deleteBook = useCallback(
    (id: string) => {
      const prevBooks = stateRef.current.books;
      const idx = prevBooks.findIndex((b) => b.id === id);
      if (idx < 0) return;
      const deleted = prevBooks[idx];
      let nextBooks = prevBooks.filter((b) => b.id !== id);
      let createdFallback: Notebook | null = null;
      if (!nextBooks.length) {
        createdFallback = mkNotebook('Untitled');
        nextBooks = [createdFallback];
      }
      const nextCur = stateRef.current.cur === id ? nextBooks[0].id : stateRef.current.cur;
      undoRef.current = [];
      redoRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      clearSelection();
      deleted.deletedAt = Date.now();
      setState((prev) => ({
        books: nextBooks,
        cur: nextCur,
        trash: [deleted, ...(prev.trash || []).filter((b) => b.id !== deleted.id)].slice(0, TRASH_MAX),
      }));
      scheduleSave(false);

      showToast('Notebook deleted', 'Undo', () => {
        setState((curState) => {
          if (curState.books.some((b) => b.id === deleted.id)) return curState;
          delete deleted.deletedAt;
          let list = curState.books;
          if (createdFallback && list.includes(createdFallback) && createdFallback.pages.every((p) => !p.items.length)) {
            list = list.filter((b) => b !== createdFallback);
          }
          const copy = [...list];
          copy.splice(Math.min(idx, copy.length), 0, deleted);
          return { ...curState, books: copy, cur: deleted.id, trash: (curState.trash || []).filter((b) => b.id !== deleted.id) };
        });
        scheduleSave(false);
      });
    },
    [clearSelection, scheduleSave, showToast]
  );

  const togglePin = useCallback(
    (id: string) => {
      setState((prev) => {
        const books = prev.books.map((b) => {
          if (b.id !== id) return b;
          if (b.pin) delete b.pin;
          else b.pin = Date.now();
          return b;
        });
        return { ...prev, books };
      });
      scheduleSave(false);
    },
    [scheduleSave]
  );

  const restoreFromTrash = useCallback(
    (id: string) => {
      const nb = (stateRef.current.trash || []).find((b) => b.id === id);
      if (!nb) return;
      delete nb.deletedAt;
      undoRef.current = [];
      redoRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      clearSelection();
      setState((prev) => ({
        ...prev,
        books: prev.books.some((b) => b.id === id) ? prev.books : [nb, ...prev.books],
        cur: id,
        trash: (prev.trash || []).filter((b) => b.id !== id),
      }));
      scheduleSave(false);
      flashStatus(`Restored “${nb.name || 'Untitled'}”`);
    },
    [clearSelection, flashStatus, scheduleSave]
  );

  const purgeFromTrash = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, trash: (prev.trash || []).filter((b) => b.id !== id) }));
      scheduleSave(false);
    },
    [scheduleSave]
  );

  const goPage = useCallback(
    (index: number) => {
      const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
      if (!b) return;
      const prevIdx = b.activePage || 0;
      const clamped = Math.max(0, Math.min(index, b.pages.length - 1));
      if (clamped === prevIdx) return;
      SSMotion.cancelCamera();
      b.activePage = clamped;
      undoRef.current = [];
      redoRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      clearSelection();
      SSMotion.pageTurn(canvasRef.current, clamped > prevIdx ? 1 : -1);
      scheduleSave(true);
    },
    [clearSelection, scheduleSave]
  );

  const addBlankPage = useCallback(() => {
    const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
    if (!b) return;
    SSMotion.cancelCamera();
    const at = (b.activePage || 0) + 1;
    const pg: NotebookPage = {
      id: uid(),
      name: `Page ${at + 1}`,
      items: [],
      view: { x: 96, y: 128, z: 1 },
      bg: { c: 'auto', p: 'dots' },
      pdfImage: null,
    };
    b.pages.splice(at, 0, pg);
    b.activePage = at;
    b.pages.forEach((p, i) => {
      if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
    });
    undoRef.current = [];
    redoRef.current = [];
    setUndoCount(0);
    setRedoCount(0);
    clearSelection();
    SSMotion.pageTurn(canvasRef.current, 1);
    scheduleSave(true);
    flashStatus(`Added page ${at + 1}`);
  }, [clearSelection, flashStatus, scheduleSave]);

  const removeCurrentPage = useCallback(() => {
    const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
    if (!b || b.pages.length <= 1) {
      flashStatus('A notebook needs at least one page');
      return;
    }
    const idx = b.activePage || 0;
    const gone = b.pages.splice(idx, 1)[0];
    b.activePage = Math.max(0, Math.min(idx, b.pages.length - 1));
    b.pages.forEach((p, i) => {
      if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
    });
    undoRef.current = [];
    redoRef.current = [];
    setUndoCount(0);
    setRedoCount(0);
    clearSelection();
    scheduleSave(true);

    showToast('Page removed', 'Undo', () => {
      if (!stateRef.current.books.includes(b) || b.pages.includes(gone)) return;
      const at = Math.min(idx, b.pages.length);
      b.pages.splice(at, 0, gone);
      b.activePage = at;
      b.pages.forEach((p, i) => {
        if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
      });
      scheduleSave(true);
    });
  }, [clearSelection, flashStatus, scheduleSave, showToast]);

  const reorderPage = useCallback(
    (from: number, to: number) => {
      const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
      if (!b || from === to || to < 0 || to >= b.pages.length) return;
      const curPg = b.pages[b.activePage || 0];
      const [moved] = b.pages.splice(from, 1);
      b.pages.splice(to, 0, moved);
      b.activePage = b.pages.indexOf(curPg);
      b.pages.forEach((p, i) => {
        if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
      });
      scheduleSave(true);
      flashStatus(`Moved page to position ${to + 1}`);
    },
    [flashStatus, scheduleSave]
  );

  const copyPageToBook = useCallback(
    (targetBook: Notebook | null) => {
      const { book: src, page: pg } = getActiveMutators();
      const copy: NotebookPage = JSON.parse(JSON.stringify(pg));
      copy.id = uid();
      let dest = targetBook;
      if (!dest) {
        dest = mkNotebook(`${src.name || 'Untitled'} copy`);
        copy.name = 'Page 1';
        dest.pages = [copy];
        initPages(dest);
        setState((prev) => ({ ...prev, books: [dest!, ...prev.books] }));
        scheduleSave(false);
        flashStatus('Page copied to a new notebook');
        return;
      }
      initPages(dest);
      const at = dest === src ? (src.activePage || 0) + 1 : dest.pages.length;
      dest.pages.splice(at, 0, copy);
      dest.pages.forEach((p, i) => {
        if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
      });
      if (dest === src) {
        src.activePage = at;
        clearSelection();
      }
      scheduleSave(true);
      flashStatus(dest === src ? 'Duplicated page' : `Copied to “${dest.name || 'Untitled'}”`);
    },
    [clearSelection, flashStatus, getActiveMutators, scheduleSave]
  );

  // Theme changes also keep automatically themed notebook pages in sync.
  const setAppearance = useCallback((next: AppTheme) => {
    const currentState = stateRef.current;
    const book = currentState.books.find((item) => item.id === currentState.cur) || currentState.books[0];
    const page = book?.pages[Math.max(0, Math.min(book.activePage || 0, book.pages.length - 1))];
    if (next === 'solar' && !canUseSolarAppearance(page?.bg)) return;
    if (next === 'solar-dark' && !canUseSolarDarkAppearance(page?.bg)) return;

    returnToSolarAfterDarkRef.current =
      next === 'dark' && themeRef.current === 'solar' && canUseSolarAppearance(page?.bg);

    const currentIsDark = isDarkAppTheme(themeRef.current);
    const nextIsDark = isDarkAppTheme(next);
    const apply = () => {
      if (currentIsDark !== nextIsDark) flipBgs(stateRef.current.books, nextIsDark);
      setTheme(next);
      scheduleSave(true);
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doc.startViewTransition(() => {
        apply();
      });
    } else {
      document.documentElement.classList.add('ss-tx');
      window.setTimeout(() => document.documentElement.classList.remove('ss-tx'), 360);
      apply();
    }
  }, [scheduleSave]);

  // Theme toggle (smooth View Transition API + fallback CSS transition)
  const toggleTheme = useCallback(() => {
    const current = themeRef.current;
    const currentState = stateRef.current;
    const book = currentState.books.find((item) => item.id === currentState.cur) || currentState.books[0];
    const page = book?.pages[Math.max(0, Math.min(book.activePage || 0, book.pages.length - 1))];

    if (current === 'solar') {
      setAppearance(canUseSolarDarkAppearance(page?.bg) ? 'solar-dark' : 'dark');
      return;
    }
    if (current === 'solar-dark') {
      setAppearance('solar');
      return;
    }
    if (current === 'dark' && returnToSolarAfterDarkRef.current && canUseSolarAppearance(page?.bg)) {
      setAppearance('solar');
      return;
    }
    setAppearance(current === 'dark' ? 'light' : 'dark');
  }, [setAppearance]);

  useEffect(() => {
    if (theme === 'solar' && !canUseSolarAppearance(activePage.bg)) setAppearance('light');
    if (theme === 'solar-dark' && !canUseSolarDarkAppearance(activePage.bg)) setAppearance('dark');
  }, [theme, activePage.bg?.c, activePage.bg?.alt, activePage.bg?.custom, setAppearance]);

  // Clipboard & Selection
  const expandGroups = useCallback(
    (arr: CanvasItem[]): CanvasItem[] => {
      const { page } = getActiveMutators();
      const gids = new Set(arr.filter((i) => i.gid).map((i) => i.gid!));
      return gids.size ? page.items.filter((i) => arr.includes(i) || (i.gid && gids.has(i.gid))) : arr;
    },
    [getActiveMutators]
  );

  const pickedItems = useCallback((): CanvasItem[] => {
    const base =
      selRef.current && !selectedItemsRef.current.includes(selRef.current)
        ? [selRef.current]
        : selectedItemsRef.current.length
        ? [...selectedItemsRef.current]
        : selRef.current
        ? [selRef.current]
        : [];
    return expandGroups(base);
  }, [expandGroups]);

  const cloneItems = (arr: CanvasItem[], dx: number, dy: number): CanvasItem[] => {
    const gidMap: Record<string, string> = {};
    return arr.map((it) => {
      const c = JSON.parse(JSON.stringify(it)) as CanvasItem;
      if (c.gid) c.gid = gidMap[c.gid] || (gidMap[c.gid] = uid());
      shiftItem(c, dx, dy);
      return c;
    });
  };

  const copySelection = useCallback(
    (cut: boolean) => {
      const a = pickedItems();
      if (!a.length) return;
      clipRef.current = cloneItems(a, 0, 0);
      if (cut) {
        const { page } = getActiveMutators();
        pushUndoSnapshot();
        page.items = page.items.filter((i) => !a.includes(i));
        clearSelection();
        scheduleSave(true);
      }
      flashStatus(cut ? 'Cut' : 'Copied');
    },
    [clearSelection, flashStatus, getActiveMutators, pickedItems, pushUndoSnapshot, scheduleSave]
  );

  const pasteSelection = useCallback(() => {
    if (!clipRef.current?.length) return;
    const { page } = getActiveMutators();
    pushUndoSnapshot();
    const added = cloneItems(clipRef.current, 24, 24);
    clipRef.current = added;
    page.items.push(...added);
    selectedItemsRef.current = added;
    selRef.current = added[added.length - 1];
    setTool('sel');
    scheduleSave(true);
  }, [getActiveMutators, pushUndoSnapshot, scheduleSave]);

  const duplicateSelection = useCallback(() => {
    const a = pickedItems();
    if (!a.length) return;
    const { page } = getActiveMutators();
    pushUndoSnapshot();
    const added = cloneItems(a, 24, 24);
    page.items.push(...added);
    selectedItemsRef.current = added;
    selRef.current = added[added.length - 1];
    scheduleSave(true);
  }, [getActiveMutators, pickedItems, pushUndoSnapshot, scheduleSave]);

  const groupSelection = useCallback(() => {
    const a = selectedItemsRef.current.length
      ? selectedItemsRef.current
      : selRef.current
      ? [selRef.current]
      : [];
    if (a.length < 2) {
      flashStatus('Select at least two items first');
      return;
    }
    const { page } = getActiveMutators();
    pushUndoSnapshot();
    const gid = uid();
    a.forEach((it) => {
      it.gid = gid;
    });
    selectedItemsRef.current = page.items.filter((it) => it.gid === gid);
    selRef.current = selectedItemsRef.current[selectedItemsRef.current.length - 1];
    scheduleSave(true);
    flashStatus(`Grouped ${selectedItemsRef.current.length} items`);
  }, [flashStatus, getActiveMutators, pushUndoSnapshot, scheduleSave]);

  // Insert Image & Photo Background & PDF Import & Image Pages
  const handleInsertImage = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        flashStatus('Choose an image file');
        return;
      }
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const max = 1800;
        const scale = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.max(1, Math.round(im.naturalWidth * scale));
        const h = Math.max(1, Math.round(im.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d')!.drawImage(im, 0, 0, w, h);
        c.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) return;
            const rd = new FileReader();
            rd.onload = () => {
              const cv = canvasRef.current;
              if (!cv) return;
              const r = cv.getBoundingClientRect();
              const { page } = getActiveMutators();
              const iw = Math.min(w, Math.max(100, (r.width * 0.56) / page.view.z));
              const ih = (iw * h) / w;
              pushUndoSnapshot();
              const item: ImageItem = {
                t: 'img',
                src: rd.result as string,
                x: (r.width / 2 - page.view.x) / page.view.z - iw / 2,
                y: (r.height / 2 - page.view.y) / page.view.z - ih / 2,
                w: iw,
                h: ih,
                alt: file.name || 'Image',
              };
              page.items.push(item);
              setTool('sel');
              selRef.current = item;
              selectedItemsRef.current = [item];
              scheduleSave(true);
              flashStatus('Image added · drag corner to resize');
            };
            rd.readAsDataURL(blob);
          },
          'image/webp',
          0.88
        );
      };
      im.onerror = () => {
        URL.revokeObjectURL(url);
        flashStatus('Could not read that image');
      };
      im.src = url;
    },
    [flashStatus, getActiveMutators, pushUndoSnapshot, scheduleSave]
  );

  const handleUploadBgPhoto = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const u = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const scale = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.max(1, Math.round(im.naturalWidth * scale));
        const h = Math.max(1, Math.round(im.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d')!.drawImage(im, 0, 0, w, h);
        c.toBlob(
          (blob) => {
            URL.revokeObjectURL(u);
            if (!blob) return;
            const rd = new FileReader();
            rd.onload = () => {
              const { page } = getActiveMutators();
              page.bg = { ...(page.bg || { c: 'auto', p: 'dots' }), image: rd.result as string, imageOpacity: 0.28 };
              scheduleSave(true);
              flashStatus('Photo background added');
            };
            rd.readAsDataURL(blob);
          },
          'image/webp',
          0.86
        );
      };
      im.onerror = () => {
        URL.revokeObjectURL(u);
        flashStatus('Could not read that image');
      };
      im.src = u;
    },
    [flashStatus, getActiveMutators, scheduleSave]
  );

  const handleImportPdf = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        flashStatus('Choose a PDF file');
        return;
      }
      flashStatus('Opening PDF…');
      try {
        const w = canvasRef.current?.clientWidth || window.innerWidth;
        const { pages, total } = await importPdfFile(file, w, (m) => setStatusText(m));
        const book = mkNotebook(file.name.replace(/\.pdf$/i, '') || 'PDF notebook');
        book.pages = pages;
        book.activePage = 0;
        initPages(book);
        undoRef.current = [];
        redoRef.current = [];
        setUndoCount(0);
        setRedoCount(0);
        clearSelection();
        setState((prev) => ({ ...prev, books: [book, ...prev.books], cur: book.id }));
        scheduleSave(false);
        flashStatus(
          total > pages.length
            ? `Imported the first ${pages.length} of ${total} pages`
            : `PDF imported · ${pages.length} pages`
        );
      } catch {
        flashStatus('Could not import PDF');
      }
    },
    [clearSelection, flashStatus, scheduleSave]
  );

  const handleAddImagePages = useCallback(
    async (files: FileList) => {
      const list = [...files].filter((f) => f.type.startsWith('image/'));
      if (!list.length) return;
      flashStatus(list.length > 1 ? `Adding ${list.length} pages…` : 'Adding page…');
      const b = stateRef.current.books.find((z) => z.id === stateRef.current.cur);
      if (!b) return;
      let at = (b.activePage || 0) + 1;
      let added = 0;
      for (const f of list) {
        try {
          const u = URL.createObjectURL(f);
          const im = await new Promise<HTMLImageElement>((res, rej) => {
            const img = new Image();
            img.onload = () => {
              URL.revokeObjectURL(u);
              res(img);
            };
            img.onerror = () => {
              URL.revokeObjectURL(u);
              rej();
            };
            img.src = u;
          });
          const c = document.createElement('canvas');
          c.width = 1632;
          c.height = 2112;
          const g = c.getContext('2d')!;
          g.fillStyle = '#fff';
          g.fillRect(0, 0, c.width, c.height);
          const s = Math.min(c.width / im.naturalWidth, c.height / im.naturalHeight);
          const iw = im.naturalWidth * s;
          const ih = im.naturalHeight * s;
          g.drawImage(im, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih);
          b.pages.splice(at, 0, {
            id: uid(),
            name: `Page ${at + 1}`,
            items: [],
            view: { x: 24, y: 24, z: 0.5 },
            bg: { c: 'auto', p: 'none' },
            pdfImage: c.toDataURL('image/jpeg', 0.9),
          });
          at++;
          added++;
        } catch {
          // skip
        }
      }
      if (!added) return;
      b.activePage = at - 1;
      b.pages.forEach((p, i) => {
        if (!p.name || /^Page \d+$/.test(p.name)) p.name = `Page ${i + 1}`;
      });
      clearSelection();
      scheduleSave(true);
      flashStatus(added > 1 ? `${added} image pages added` : 'Image added as a page');
    },
    [clearSelection, flashStatus, scheduleSave]
  );

  // Export & Backup actions
  const safeFileBase = () => (activeBook.name || 'Untitled').replace(/[^\w\- ]+/g, '').trim() || 'Solarscribe';

  const exportPng = useCallback(async () => {
    try {
      const c = await renderPageForExport(activePage);
      c.toBlob((b) => {
        if (b) downloadBlob(b, `${safeFileBase()}.png`);
      });
    } catch {
      flashStatus('Could not export PNG');
    }
  }, [activePage, activeBook.name, flashStatus]);

  const exportPdf = useCallback(async () => {
    try {
      const c = await renderPageForExport(activePage);
      downloadBlob(buildPdfBlob([c]), `${safeFileBase()}.pdf`);
    } catch {
      flashStatus('Could not export PDF');
    }
  }, [activePage, activeBook.name, flashStatus]);

  const exportWholePdf = useCallback(async () => {
    flashStatus('Preparing notebook PDF…');
    try {
      const canvases: HTMLCanvasElement[] = [];
      for (const pg of activeBook.pages) {
        canvases.push(await renderPageForExport(pg));
      }
      downloadBlob(buildPdfBlob(canvases), `${safeFileBase()}.pdf`);
      flashStatus(`Exported ${canvases.length} pages`);
    } catch {
      flashStatus('Could not export notebook PDF');
    }
  }, [activeBook, flashStatus]);

  const exportWholePng = useCallback(async () => {
    for (let i = 0; i < activeBook.pages.length; i++) {
      const c = await renderPageForExport(activeBook.pages[i]);
      await new Promise<void>((res) =>
        c.toBlob((b) => {
          if (b) downloadBlob(b, `${safeFileBase()}-page-${i + 1}.png`);
          res();
        })
      );
    }
    flashStatus(`Exported ${activeBook.pages.length} PNGs`);
  }, [activeBook, flashStatus]);

  const fileBase = (name: string) => (name || 'notebook').replace(/[^\p{L}\p{N}._ -]+/gu, '').trim().slice(0, 60) || 'notebook';

  const backupAll = useCallback(() => {
    const bytes = packSolarscribe(stateRef.current.books, { library: true, cur: stateRef.current.cur, title: 'Solarscribe backup' });
    downloadBlob(new Blob([bytes as BlobPart], { type: SOLARSCRIBE_MIME }), `solarscribe-backup-${new Date().toISOString().slice(0, 10)}${SOLARSCRIBE_EXT}`);
    ssStore.markBackup();
    flashStatus('Backup downloaded');
  }, [flashStatus]);

  /** Adds opened or shared notebooks next to the existing ones (nothing is ever overwritten) and opens the first. */
  const importBooks = useCallback(
    (bs: Notebook[], message: string) => {
      bs.forEach(rollVisit);
      undoRef.current = [];
      redoRef.current = [];
      setUndoCount(0);
      setRedoCount(0);
      clearSelection();
      setState((prev) => {
        const ids = new Set(prev.books.map((b) => b.id));
        bs.forEach((b) => {
          if (ids.has(b.id)) b.id = uid();
          ids.add(b.id);
        });
        return { ...prev, books: [...prev.books, ...bs], cur: bs[0].id };
      });
      scheduleSave(false);
      flashStatus(message);
    },
    [clearSelection, flashStatus, scheduleSave]
  );

  const openFileBytes = useCallback(
    (bytes: Uint8Array) => {
      try {
        const { books } = unpackSolarscribe(bytes);
        importBooks(books, books.length === 1 ? `Opened “${books[0].name || 'Untitled'}”` : `Opened ${books.length} notebooks`);
      } catch (e) {
        flashStatus((e as Error).message || 'Could not open this file');
      }
    },
    [flashStatus, importBooks]
  );

  const restoreBackup = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `${SOLARSCRIBE_EXT},.json,application/json,${SOLARSCRIBE_MIME}`;
    input.onchange = async () => {
      const f = input.files?.[0];
      if (f) openFileBytes(new Uint8Array(await f.arrayBuffer()));
    };
    input.click();
  }, [openFileBytes]);

  const exportNotebookFile = useCallback(() => {
    const book = stateRef.current.books.find((b) => b.id === stateRef.current.cur);
    if (!book) return;
    downloadBlob(new Blob([packSolarscribe([book]) as BlobPart], { type: SOLARSCRIBE_MIME }), `${fileBase(book.name)}${SOLARSCRIBE_EXT}`);
    flashStatus('Notebook saved as a .solarscribe file');
  }, [flashStatus]);

  /** A link that holds the notebook itself (no server); big notebooks are shared as a file instead. */
  // A graphics driver reset can wipe the canvas (it then shows black until the next redraw).
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const redo = () => requestDraw();
    cv.addEventListener('contextrestored', redo);
    document.addEventListener('visibilitychange', redo);
    window.addEventListener('focus', redo);
    return () => {
      cv.removeEventListener('contextrestored', redo);
      document.removeEventListener('visibilitychange', redo);
      window.removeEventListener('focus', redo);
    };
  }, [requestDraw, ll]);

  // ---- Two-way folder sync (see utils/folderSync.ts)
  const syncBusy = useRef(false);
  const applySync = useCallback(
    (res: SyncResult) => {
      if (!res.pulls.length && !res.conflicts.length && !res.trashIds.length) return;
      setState((prev) => {
        const books = [...prev.books];
        const trash = [...(prev.trash || [])];
        const copy = (b: Notebook): Notebook => {
          const c: Notebook = { ...b, id: uid(), name: `${b.name || 'Untitled'} (other device)` };
          initPages(c);
          return c;
        };
        for (const p of res.pulls) {
          const remote: Notebook = { ...p.remote };
          initPages(remote);
          const i = books.findIndex((b) => b.id === remote.id);
          if (i < 0) books.push(remote);
          // Edited here while the sync ran: keep both instead of replacing.
          else if (hashBook(books[i]) !== p.localHash) books.push(copy(p.remote));
          else {
            const old = books[i];
            books[i] = { ...remote, view: old.view, activePage: Math.min(old.activePage, remote.pages.length - 1), time: old.time };
          }
        }
        res.conflicts.forEach((c) => books.push(copy(c)));
        for (const id of res.trashIds) {
          const i = books.findIndex((b) => b.id === id);
          if (i >= 0 && books.length > 1) trash.unshift({ ...books.splice(i, 1)[0], deletedAt: Date.now() });
        }
        return { ...prev, books, trash, cur: books.some((b) => b.id === prev.cur) ? prev.cur : books[0].id };
      });
      scheduleSave(false);
    },
    [scheduleSave]
  );
  const runFolderSync = useCallback(async () => {
    if (syncBusy.current || !hydratedRef.current || !ssStore.folder || !ssStore.folderOk) return;
    try {
      if (localStorage.getItem(SYNC_KEY) !== '1') return;
    } catch {
      return;
    }
    syncBusy.current = true;
    try {
      const s = stateRef.current;
      const res = await syncFolder(ssStore.folder, s.books, (s.trash || []).map((b) => b.id), loadMemo());
      saveMemo(res.memo);
      applySync(res);
      if (res.pulls.length || res.conflicts.length) {
        flashStatus(res.conflicts.length ? 'Synced. Notebooks changed on two devices were kept as separate copies' : 'Synced changes from your folder');
      }
    } catch {
      ssStore.folderOk = false; // permission lost or folder gone: the footer offers to resume
    } finally {
      syncBusy.current = false;
    }
  }, [applySync, flashStatus]);
  useEffect(() => {
    const t0 = window.setTimeout(() => void runFolderSync(), 4000);
    const iv = window.setInterval(() => void runFolderSync(), 30000);
    const onVis = () => !document.hidden && void runFolderSync();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [runFolderSync]);
  const toggleFolderSync = useCallback(async () => {
    if (!ssStore.folderSupported) {
      flashStatus('Folder sync needs Chrome or Edge on a computer, or the desktop app');
      return;
    }
    try {
      if (localStorage.getItem(SYNC_KEY) === '1') {
        localStorage.setItem(SYNC_KEY, '0');
        flashStatus('Folder sync is off. Your notebooks stay as they are');
        return;
      }
      if (!ssStore.folder) await ssStore.pickFolder();
      else if (!ssStore.folderOk && !(await ssStore.reconnectFolder())) return;
      localStorage.setItem(SYNC_KEY, '1');
      showToast('Folder sync is on. Pick the same folder (inside Google Drive, OneDrive, iCloud or Syncthing) in Solarscribe on your other devices.', undefined, undefined, 9000);
      void runFolderSync();
    } catch {
      /* canceled */
    }
  }, [flashStatus, runFolderSync, showToast]);

  const [qr, setQr] = useState<{ svg: string; title: string } | null>(null);
  const shareNotebookQr = useCallback(async () => {
    const book = stateRef.current.books.find((b) => b.id === stateRef.current.cur);
    if (!book) return;
    try {
      const link = await notebookToLink(book);
      if (!link) {
        flashStatus('This notebook has pictures or PDFs, so it cannot be a link or QR code. Save it as a file');
        return;
      }
      if (!fitsInQr(link)) {
        flashStatus('Too big for a QR code. Share the link or the file instead');
        return;
      }
      setQr({ svg: qrSvg(await qrMatrix(link)), title: book.name || 'Untitled' });
    } catch {
      flashStatus('Could not make the QR code');
    }
  }, [flashStatus]);

  const copyAppLink = useCallback(async () => {
    const book = stateRef.current.books.find((b) => b.id === stateRef.current.cur);
    if (!book) return;
    try {
      const link = await notebookToLink(book);
      if (!link) {
        flashStatus('This notebook has pictures or PDFs, so it cannot be a link. Save it as a file');
        return;
      }
      await navigator.clipboard.writeText(appLinkFromShareLink(link));
      flashStatus('Copied. Opens in the Solarscribe desktop app when it is installed');
    } catch {
      flashStatus('Could not copy the link');
    }
  }, [flashStatus]);

  const shareNotebook = useCallback(async () => {
    const book = stateRef.current.books.find((b) => b.id === stateRef.current.cur);
    if (!book) return;
    try {
      const link = await notebookToLink(book);
      if (link) {
        const r = await shareText(link, book.name || 'Solarscribe notebook');
        if (r === 'copied') flashStatus('Link copied. Anyone who opens it can import this notebook');
        else if (r === 'shared') flashStatus('Notebook link shared');
        else if (r === 'failed') flashStatus('Could not share the link');
        return;
      }
      const name = `${fileBase(book.name)}${SOLARSCRIBE_EXT}`;
      const blob = new Blob([packSolarscribe([book]) as BlobPart], { type: SOLARSCRIBE_MIME });
      if (isAndroidApp()) {
        await shareBlob(blob, name);
        return;
      }
      const file = new File([blob], name, { type: SOLARSCRIBE_MIME });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: book.name || 'Solarscribe notebook' });
      else downloadBlob(blob, name);
      flashStatus('Too big for a link, so it is shared as a file');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') flashStatus('Could not share the notebook');
    }
  }, [flashStatus]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => {
      setOnline(false);
      showToast("You're offline. Your notes are still saved on this device.", undefined, undefined, 4000);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [showToast]);

  // Files the system opens with Solarscribe, and notebooks arriving in a shared link
  const openFileRef = useRef(openFileBytes);
  openFileRef.current = openFileBytes;
  useEffect(() => {
    if (!hydrated) return;
    const stop = onOpenedFile((f) => openFileRef.current(f.bytes));
    const handleHash = () => {
      const data = sharedDataFromHash(location.hash);
      if (!data) return;
      history.replaceState(null, '', location.pathname + location.search);
      linkToNotebook(data)
        .then((nb) =>
          showToast(
            `A shared notebook: “${nb.name || 'Untitled'}” (${nb.pages.length} ${nb.pages.length === 1 ? 'page' : 'pages'})`,
            'Import',
            () => importBooks([{ ...nb, id: uid() }], `Imported “${nb.name || 'Untitled'}”`),
            0
          )
        )
        .catch(() => flashStatus('This shared link could not be opened'));
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => {
      stop();
      window.removeEventListener('hashchange', handleHash);
    };
  }, [hydrated, flashStatus, importBooks, showToast]);

  const sharePage = useCallback(async () => {
    try {
      const c = await renderPageForExport(activePage);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (!blob) return;
      const f = new File([blob], `${safeFileBase()}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: safeFileBase() });
      } else {
        flashStatus('Use Save page as PNG to download');
      }
    } catch {
      // ignore cancel
    }
  }, [activePage, activeBook.name, flashStatus]);

  // Auto-convert handwriting queue
  const processAutoConvert = useCallback(async () => {
    if (modeRef.current === 'draw') {
      autoConvertTimerRef.current = window.setTimeout(processAutoConvert, 600);
      return;
    }
    const { page } = getActiveMutators();
    const pending = autoConvertQueueRef.current.filter((i) => page.items.includes(i));
    autoConvertQueueRef.current = [];
    if (!pending.length) return;
    try {
      const txt = await recognizeHandwriting(pending, page.items, {
        online: prefsRef.current.rm !== 0,
        lang: resolveRecogLang(prefsRef.current.rl),
      });
      const clean = txt.replace(/\s*\n\s*/g, ' ').trim();
      if (!clean) return;
      const u = ubb(pending);
      pushUndoSnapshot();
      const z2 = Math.max(18, Math.min(64, Math.round((u[3] - u[1]) / 1.25)));
      page.items = page.items.filter((i) => i.t !== 's' || !pending.includes(i));
      page.items.push({
        t: 't',
        x: u[0],
        y: u[1] - z2 * 0.1,
        s: clean,
        c: pending[0].c,
        z: z2,
        f: prefsRef.current.af || 'indie',
      });
      scheduleSave(true);
      flashStatus('Converted to text');
    } catch {
      // silent if offline/unrecognized
    }
  }, [flashStatus, getActiveMutators, pushUndoSnapshot, scheduleSave]);

  // Canvas Pointer Engine
  const updateErase = useCallback(
    (w: [number, number]) => {
      const { page } = getActiveMutators();
      const r = Math.max(3, Math.min(80, prefsRef.current.es || 10)) / page.view.z;
      const f = eLastRef.current || w;
      const part = !!prefsRef.current.em;
      eLastRef.current = w;
      const x0 = Math.min(f[0], w[0]) - r;
      const x1 = Math.max(f[0], w[0]) + r;
      const y0 = Math.min(f[1], w[1]) - r;
      const y1 = Math.max(f[1], w[1]) + r;
      const far = (b: [number, number, number, number], m: number) =>
        b[2] + m < x0 || b[0] - m > x1 || b[3] + m < y0 || b[1] - m > y1;

      const out: CanvasItem[] = [];
      let changed = false;
      for (const i of page.items) {
        if (prefsRef.current.eh && !(i.t === 's' && i.hl)) {
          out.push(i);
          continue;
        }
        if (i.t === 's') {
          if (far(bb(i), 0)) {
            out.push(i);
            continue;
          }
          const c = eraseStroke(i, f, w, r);
          if (c) {
            changed = true;
            if (part) out.push(...c);
          } else {
            out.push(i);
          }
          continue;
        }
        if (i.t === 'h') {
          if (far(bb(i), i.w)) {
            out.push(i);
            continue;
          }
          const c = eraseShape(i, f, w, r);
          if (c) {
            changed = true;
            if (part) out.push(...c);
          } else {
            out.push(i);
          }
          continue;
        }
        if (part) {
          if (eraseMask(i, f, w, r)) {
            changed = true;
            eTouchRef.current.add(i);
          }
          out.push(i);
          continue;
        }
        let h = hit(i, w[0], w[1], r);
        if (!h && f !== w) {
          const n = Math.ceil(Math.hypot(w[0] - f[0], w[1] - f[1]) / r);
          for (let j = 1; j < n && !h; j++) {
            h = hit(i, f[0] + ((w[0] - f[0]) * j) / n, f[1] + ((w[1] - f[1]) * j) / n, r);
          }
        }
        if (h) changed = true;
        else out.push(i);
      }
      if (changed) {
        page.items = out;
        if (selRef.current && !out.includes(selRef.current)) selRef.current = null;
        selectedItemsRef.current = selectedItemsRef.current.filter((q) => out.includes(q));
      }
    },
    [getActiveMutators]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    if (!cv || !hydratedRef.current) return;
    if (e.pointerType === 'pen') {
      lastPenRef.current = performance.now();
    } else if (
      e.pointerType === 'touch' &&
      prefsRef.current.pm &&
      toolRef.current !== 'hand' &&
      performance.now() - lastPenRef.current < 700
    ) {
      return; // a resting palm or finger while the pen is near
    }
    SSMotion.cancelCamera();
    setShapeMenuOpen(false);
    setBgPanelOpen(false);
    setPenSettingsOpen(false);
    setExportMenuOpen(false);
    setCopyPageOpen(false);
    setContextMenu(null);

    if (e.button === 2) return;
    cv.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, [e.clientX, e.clientY]);

    // Quick taps with two or three fingers: undo / redo
    if (e.pointerType === 'touch' && prefsRef.current.tg) {
      const now = performance.now();
      const g = gestureRef.current;
      if (pointersRef.current.size === 1) {
        gestureRef.current = { t: now, max: 1, moved: false, start: new Map([[e.pointerId, [e.clientX, e.clientY]]]) };
      } else if (g && now - g.t < 400) {
        g.max = Math.max(g.max, pointersRef.current.size);
        g.start.set(e.pointerId, [e.clientX, e.clientY]);
      } else {
        gestureRef.current = null;
      }
    } else {
      gestureRef.current = null;
    }

    if (pointersRef.current.size >= 2) {
      if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()];
        pinchRef.current = {
          x: (pts[0][0] + pts[1][0]) / 2,
          y: (pts[0][1] + pts[1][1]) / 2,
          d: Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) || 1,
        };
      }
      // The first finger may already have put down a tiny dot; a pinch or tap is not a stroke.
      const started = curStrokeOrShapeRef.current;
      if (started && started.t === 's' && started === touchDrawRef.current && started.p.length <= 3) {
        const pg = getActiveMutators().page;
        const ix = pg.items.indexOf(started);
        if (ix >= 0) {
          pg.items.splice(ix, 1);
          undoRef.current.pop();
          setUndoCount(undoRef.current.length);
          if (touchRedoRef.current) {
            redoRef.current = touchRedoRef.current;
            setRedoCount(redoRef.current.length);
          }
          dirtyRef.current = true;
        }
      }
      touchDrawRef.current = null;
      modeRef.current = 'pinch';
      curStrokeOrShapeRef.current = null;
      return;
    }

    const r = cv.getBoundingClientRect();
    const { page } = getActiveMutators();
    const w = toWorld(e.clientX, e.clientY, r.left, r.top, page.view);
    const pr = e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5;
    const isBarrelErase = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0);

    if (spaceHeldRef.current || e.button === 1 || toolRef.current === 'hand') {
      modeRef.current = 'pan';
      return;
    }
    if (isBarrelErase || toolRef.current === 'er') {
      barrelEraseRef.current = isBarrelErase;
      pushUndoSnapshot();
      modeRef.current = 'erase';
      eLastRef.current = null;
      eTouchRef.current.clear();
      updateErase(w);
      dirtyRef.current = true;
      return;
    }
    if (toolRef.current === 'laser') {
      // The laser pointer only points: nothing is saved, nothing goes into undo.
      modeRef.current = 'laser';
      laserRef.current.push({ c: prefsRef.current.lc || '#ff3b30', pts: [[w[0], w[1], performance.now()]] });
      dirtyRef.current = true;
      return;
    }
    if (toolRef.current === 'pen' || toolRef.current === 'hl') {
      touchRedoRef.current = redoRef.current; // a two/three-finger tap must not cost the redo history
      pushUndoSnapshot();
      const stroke: StrokeItem = {
        t: 's',
        c: colorRef.current,
        w: sizeRef.current,
        hl: toolRef.current === 'hl' ? 1 : 0,
        p: [[w[0], w[1], pr]],
      };
      const brush = prefsRef.current.br;
      if (toolRef.current === 'pen' && (brush === 'fn' || brush === 'pc' || brush === 'mk')) stroke.b = brush;
      touchDrawRef.current = e.pointerType === 'touch' ? stroke : null;
      curStrokeOrShapeRef.current = stroke;
      page.items.push(stroke);
      modeRef.current = 'draw';
      dirtyRef.current = true;
      return;
    }
    if (toolRef.current === 'sel') {
      // Check image resize corner
      if (selRef.current && selRef.current.t === 'img' && selectedItemsRef.current.length <= 1) {
        const b = bb(selRef.current);
        const tol = 14 / page.view.z;
        if (Math.abs(w[0] - b[2]) < tol && Math.abs(w[1] - b[3]) < tol) {
          pushUndoSnapshot();
          modeRef.current = 'resize';
          lastWorldRef.current = w;
          resizeStartRef.current = {
            w: selRef.current.w,
            h: selRef.current.h,
            x: selRef.current.x,
            y: selRef.current.y,
            aspect: selRef.current.w / Math.max(1, selRef.current.h),
          };
          return;
        }
      }

      const hitIt = pickItem(page.items, w, page.view.z);
      if (hitIt) {
        if (e.altKey) {
          pushUndoSnapshot();
          const group = expandGroups(selectedItemsRef.current.includes(hitIt) ? selectedItemsRef.current : [hitIt]);
          const cloned = cloneItems(group, 0, 0);
          page.items.push(...cloned);
          selectedItemsRef.current = cloned;
          selRef.current = cloned[cloned.length - 1];
        } else {
          const already = selectedItemsRef.current.includes(hitIt);
          if (already && !(e.shiftKey || isMod(e))) {
            selRef.current = hitIt;
          } else if ((e.shiftKey || isMod(e)) && !already) {
            selectedItemsRef.current = [...selectedItemsRef.current, hitIt];
            selRef.current = hitIt;
          } else if ((e.shiftKey || isMod(e)) && already) {
            selectedItemsRef.current = selectedItemsRef.current.filter((q) => q !== hitIt);
            selRef.current = selectedItemsRef.current[selectedItemsRef.current.length - 1] || null;
          } else {
            selRef.current = hitIt;
            selectedItemsRef.current = hitIt.gid
              ? page.items.filter((q) => q.gid === hitIt.gid)
              : [hitIt];
          }
          if (selRef.current) pushUndoSnapshot();
        }
        modeRef.current = selRef.current ? 'move' : 0;
        lastWorldRef.current = w;
      } else {
        marqueeRef.current = [w[0], w[1], w[0], w[1]];
        if (!(e.shiftKey || isMod(e))) {
          clearSelection();
        }
        modeRef.current = 'marquee';
        lastWorldRef.current = w;
      }
      dirtyRef.current = true;
      return;
    }
    if (toolRef.current === 'tx') {
      modeRef.current = 'text';
      pendTextRef.current = w;
      return;
    }
    // Shape drawing
    pushUndoSnapshot();
    const shape: ShapeItem = {
      t: 'h',
      k: toolRef.current,
      x: w[0],
      y: w[1],
      x2: w[0],
      y2: w[1],
      c: colorRef.current,
      w: sizeRef.current,
    };
    curStrokeOrShapeRef.current = shape;
    page.items.push(shape);
    modeRef.current = 'draw';
    dirtyRef.current = true;
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    if (!cv) return;
    if (e.pointerType === 'pen') lastPenRef.current = performance.now();
    const gs = gestureRef.current;
    if (gs && !gs.moved) {
      const s0 = gs.start.get(e.pointerId);
      if (s0 && Math.hypot(e.clientX - s0[0], e.clientY - s0[1]) > 16) gs.moved = true;
    }
    const r = cv.getBoundingClientRect();
    const { page } = getActiveMutators();

    if (!pointersRef.current.has(e.pointerId)) {
      if (toolRef.current === 'er' && e.pointerType !== 'touch' && !pointersRef.current.size) {
        eHoverRef.current = toWorld(e.clientX, e.clientY, r.left, r.top, page.view);
        dirtyRef.current = true;
      } else if (eHoverRef.current && !pointersRef.current.size) {
        eHoverRef.current = null;
        dirtyRef.current = true;
      }
      return;
    }

    const prev = pointersRef.current.get(e.pointerId)!;
    pointersRef.current.set(e.pointerId, [e.clientX, e.clientY]);

    if (modeRef.current === 'pinch' && pointersRef.current.size === 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()];
      const nx = (pts[0][0] + pts[1][0]) / 2;
      const ny = (pts[0][1] + pts[1][1]) / 2;
      const nd = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) || 1;
      page.view = zoomViewAt(page.view, nx, ny, r.left, r.top, nd / pinchRef.current.d);
      page.view.x += nx - pinchRef.current.x;
      page.view.y += ny - pinchRef.current.y;
      pinchRef.current = { x: nx, y: ny, d: nd };
      dirtyRef.current = true;
      return;
    }
    if (pointersRef.current.size > 1) return;

    if (modeRef.current === 'laser') {
      const s = laserRef.current[laserRef.current.length - 1];
      if (s) {
        const ev = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
        for (const c of ev.length ? ev : [e.nativeEvent as PointerEvent]) {
          const lw = toWorld(c.clientX, c.clientY, r.left, r.top, page.view);
          s.pts.push([lw[0], lw[1], performance.now()]);
        }
      }
      dirtyRef.current = true;
      return;
    }
    if (modeRef.current === 'pan') {
      page.view.x += e.clientX - prev[0];
      page.view.y += e.clientY - prev[1];
      dirtyRef.current = true;
      scheduleSave(false);
      return;
    }

    // Hold-to-snap timer for pen
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    if (
      modeRef.current === 'draw' &&
      curStrokeOrShapeRef.current?.t === 's' &&
      !curStrokeOrShapeRef.current.hl &&
      pointersRef.current.size === 1
    ) {
      holdTimerRef.current = window.setTimeout(() => {
        const cur = curStrokeOrShapeRef.current;
        if (!cur || cur.t !== 's') return;
        const snapped = classifyStrokeToShape(cur, page.view.z, false);
        if (!snapped) return;
        const idx = page.items.indexOf(cur);
        if (idx >= 0) {
          page.items[idx] = snapped;
          curStrokeOrShapeRef.current = snapped;
          if (snapped.k !== 'line') modeRef.current = 'snapped';
          dirtyRef.current = true;
        }
      }, 520);
    }

    const nativeEv = e.nativeEvent as PointerEvent;
    const coalesced = nativeEv.getCoalescedEvents ? nativeEv.getCoalescedEvents() : [];
    predRef.current = null;
    const list = coalesced.length ? coalesced : [nativeEv];

    for (const q of list) {
      const w = toWorld(q.clientX, q.clientY, r.left, r.top, page.view);
      if (modeRef.current === 'draw' && curStrokeOrShapeRef.current) {
        const cur = curStrokeOrShapeRef.current;
        if (cur.t === 's') {
          const last = cur.p[cur.p.length - 1];
          const f = 1 - prefsRef.current.sm * 0.85;
          const sx = last[0] + (w[0] - last[0]) * f;
          const sy = last[1] + (w[1] - last[1]) * f;
          cur.raw = w;
          const pressure = q.pointerType === 'pen' ? last[2] * 0.45 + (q.pressure || 0.5) * 0.55 : 0.5;
          if (Math.hypot(sx - last[0], sy - last[1]) > 0.4 / page.view.z) {
            cur.p.push([sx, sy, pressure]);
          }
        } else {
          let X = w[0];
          let Y = w[1];
          if (q.shiftKey) {
            const dx = X - cur.x;
            const dy = Y - cur.y;
            if (cur.k === 'line' || cur.k === 'arrow' || cur.k === 'darrow') {
              const L = Math.hypot(dx, dy);
              const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
              X = cur.x + L * Math.cos(a);
              Y = cur.y + L * Math.sin(a);
            } else {
              const m = Math.max(Math.abs(dx), Math.abs(dy));
              X = cur.x + (dx < 0 ? -m : m);
              Y = cur.y + (dy < 0 ? -m : m);
            }
          }
          cur.x2 = X;
          cur.y2 = Y;
        }
      } else if (modeRef.current === 'erase') {
        updateErase(w);
      } else if (modeRef.current === 'marquee' && marqueeRef.current) {
        marqueeRef.current[2] = w[0];
        marqueeRef.current[3] = w[1];
      } else if (modeRef.current === 'resize' && selRef.current?.t === 'img' && resizeStartRef.current) {
        const nw = Math.max(24, w[0] - selRef.current.x);
        const nh = Math.max(24, w[1] - selRef.current.y);
        if (e.shiftKey) {
          selRef.current.w = nw;
          selRef.current.h = nh;
        } else {
          const ar = resizeStartRef.current.aspect;
          if (nw / Math.max(1, nh) > ar) {
            selRef.current.w = nw;
            selRef.current.h = nw / ar;
          } else {
            selRef.current.h = nh;
            selRef.current.w = nh * ar;
          }
        }
      } else if (modeRef.current === 'move' && selRef.current) {
        const dx = w[0] - lastWorldRef.current[0];
        const dy = w[1] - lastWorldRef.current[1];
        const moving = selectedItemsRef.current.length ? selectedItemsRef.current : [selRef.current];
        moving.forEach((it) => shiftItem(it, dx, dy));
        lastWorldRef.current = w;
      }
    }
    const live = curStrokeOrShapeRef.current;
    if (modeRef.current === 'draw' && live && live.t === 's' && nativeEv.getPredictedEvents) {
      const tail = live.p[live.p.length - 1];
      const pts: StrokePoint[] = [];
      for (const q of nativeEv.getPredictedEvents().slice(0, 3)) {
        const pw = toWorld(q.clientX, q.clientY, r.left, r.top, page.view);
        pts.push([pw[0], pw[1], tail[2]]);
      }
      if (pts.length) predRef.current = { item: live, pts };
      dirtyRef.current = true;
    }
    dirtyRef.current = true;
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return; // an ignored touch, or a pointer we never tracked
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size) return;
    predRef.current = null;
    if (modeRef.current === 'laser') {
      modeRef.current = 0;
      gestureRef.current = null;
      return;
    }
    const tap = gestureRef.current;
    gestureRef.current = null;
    if (tap && !tap.moved && tap.max >= 2 && tap.max <= 3 && performance.now() - tap.t < 350 && e.pointerType === 'touch') {
      modeRef.current = 0;
      pinchRef.current = null;
      if (tap.max === 2) doUndo();
      else doRedo();
      flashStatus(tap.max === 2 ? 'Undo' : 'Redo');
      return;
    }

    const { page } = getActiveMutators();
    if (modeRef.current === 'erase') {
      eHoverRef.current = e.pointerType === 'touch' ? null : eLastRef.current;
      barrelEraseRef.current = false;
    }

    const cur = curStrokeOrShapeRef.current;
    if (cur && cur.t === 's' && cur.raw) {
      const last = cur.p[cur.p.length - 1];
      if (Math.hypot(cur.raw[0] - last[0], cur.raw[1] - last[1]) > 0.4) {
        cur.p.push([cur.raw[0], cur.raw[1], last[2]]);
      }
      delete cur.raw;

      // Scribble to erase check
      if (prefsRef.current.sc && !cur.hl && toolRef.current === 'pen' && modeRef.current === 'draw') {
        const matched = findScribbledItems(cur, page.items, page.view.z);
        if (matched.length) {
          page.items = page.items.filter((i) => i !== cur && !matched.includes(i));
          clearSelection();
          flashStatus(`Scribbled out ${matched.length} ${matched.length > 1 ? 'items' : 'item'}`);
          modeRef.current = 0;
          curStrokeOrShapeRef.current = null;
          scheduleSave(true);
          return;
        }
      }

      // Auto-shape check
      if (prefsRef.current.as && !cur.hl && modeRef.current === 'draw' && toolRef.current === 'pen') {
        const auto = classifyStrokeToShape(cur, page.view.z, true);
        if (auto) {
          const idx = page.items.indexOf(cur);
          if (idx >= 0) page.items[idx] = auto;
        }
      }

      // Auto-convert handwriting queue
      if (prefsRef.current.ac && !cur.hl && toolRef.current === 'pen') {
        autoConvertQueueRef.current.push(cur);
        if (autoConvertTimerRef.current) window.clearTimeout(autoConvertTimerRef.current);
        autoConvertTimerRef.current = window.setTimeout(processAutoConvert, 1500);
      }
    }

    if (modeRef.current === 'text' && pendTextRef.current) {
      const hitText = pickItem(page.items, pendTextRef.current, page.view.z, 't') as TextItem | null;
      if (hitText) {
        hitText.hide = 1;
        setEditingText({ item: hitText, isNew: false });
      } else {
        setEditingText({
          item: {
            t: 't',
            x: pendTextRef.current[0],
            y: pendTextRef.current[1],
            s: '',
            c: colorRef.current,
            z: curFontSizeRef.current,
            f: curFontRef.current,
          },
          isNew: true,
        });
      }
    }

    if (modeRef.current === 'marquee' && marqueeRef.current) {
      const r = marqueeRef.current;
      const l = Math.min(r[0], r[2]);
      const t = Math.min(r[1], r[3]);
      const rr = Math.max(r[0], r[2]);
      const bb0 = Math.max(r[1], r[3]);
      if (Math.hypot(rr - l, bb0 - t) < 5 / page.view.z) {
        if (!(e.shiftKey || isMod(e))) clearSelection();
      } else {
        const found = page.items.filter((it) => {
          const b = bb(it);
          return b[0] <= rr && b[2] >= l && b[1] <= bb0 && b[3] >= t;
        });
        selectedItemsRef.current =
          e.shiftKey || isMod(e)
            ? [...new Set([...selectedItemsRef.current, ...found])]
            : found;
        selRef.current = selectedItemsRef.current[selectedItemsRef.current.length - 1] || null;
      }
      marqueeRef.current = null;
    }

    if (stylePendingRef.current && (selectedItemsRef.current.length > 0 || selRef.current)) {
      stylePendingRef.current = false;
      setToolMenu('style');
    }
    if (modeRef.current && modeRef.current !== 'text' && modeRef.current !== 'marquee') {
      scheduleSave(true);
    }
    modeRef.current = 0;
    curStrokeOrShapeRef.current = null;
    pendTextRef.current = null;
    resizeStartRef.current = null;
    dirtyRef.current = true;
  };

  // Wheel / trackpad zoom glides to its target instead of jumping: each wheel tick adds to a
  // pending zoom amount, and every frame applies a share of it (about a 70 ms time constant).
  const zoomAnimRef = useRef({ log: 0, x: 0, y: 0, raf: 0, last: 0 });
  const runZoomAnim = useCallback(() => {
    const zp = zoomAnimRef.current;
    if (zp.raf) return;
    const step = (now: number) => {
      const cv = canvasRef.current;
      if (!cv) {
        zp.raf = 0;
        zp.log = 0;
        zp.last = 0;
        return;
      }
      const dt = Math.min(64, zp.last ? now - zp.last : 16);
      zp.last = now;
      let take = zp.log * (1 - Math.exp(-dt / 70));
      if (Math.abs(zp.log) < 0.0006) take = zp.log;
      zp.log -= take;
      const r = cv.getBoundingClientRect();
      const { page } = getActiveMutators();
      page.view = zoomViewAt(page.view, zp.x, zp.y, r.left, r.top, Math.exp(take));
      dirtyRef.current = true;
      if (Math.abs(zp.log) >= 0.0006) {
        zp.raf = requestAnimationFrame(step);
      } else {
        zp.raf = 0;
        zp.last = 0;
        zp.log = 0;
        scheduleSave(true);
      }
    };
    zp.raf = requestAnimationFrame(step);
  }, [getActiveMutators, scheduleSave]);

  const handleCanvasWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const { page } = getActiveMutators();
    const u = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * u;
    const dy = e.deltaY * u;
    if (e.ctrlKey || (isMac && e.metaKey)) {
      const factor = Math.exp(-dy * (e.ctrlKey && Math.abs(dy) < 50 ? 0.01 : 0.0015));
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        page.view = zoomViewAt(page.view, e.clientX, e.clientY, r.left, r.top, factor);
        scheduleSave(true);
      } else {
        const zp = zoomAnimRef.current;
        zp.log = Math.max(-1.2, Math.min(1.2, zp.log + Math.log(factor)));
        zp.x = e.clientX;
        zp.y = e.clientY;
        runZoomAnim();
      }
    } else {
      page.view.x -= dx;
      page.view.y -= dy;
      dirtyRef.current = true;
      scheduleSave(false);
    }
  }, [getActiveMutators, runZoomAnim, scheduleSave]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.addEventListener('wheel', handleCanvasWheel, { passive: false });
    return () => cv.removeEventListener('wheel', handleCanvasWheel);
  }, [handleCanvasWheel]);

  // Global keyboard shortcuts
  const commands: CommandEntry[] = useMemo(
    () => [
      { label: 'New notebook', shortcut: '', run: createNewBook },
      { label: 'Open library', shortcut: 'L', run: () => setLibraryOpen(true) },
      { label: 'Add the tour and example notebooks', shortcut: '', run: () => importBooks(createIntroNotebooks(zm, kk('K'), window.innerWidth, window.innerHeight), 'Added the tour and example notebooks') },
      { label: 'Add notebook page', shortcut: '', run: addBlankPage },
      { label: 'Move page earlier', shortcut: '', run: () => reorderPage(activePageIdx, activePageIdx - 1) },
      { label: 'Move page later', shortcut: '', run: () => reorderPage(activePageIdx, activePageIdx + 1) },
      { label: 'Import PDF notebook', shortcut: '', run: () => document.getElementById('pdfpick')?.click() },
      { label: 'Download offline tools', shortcut: '', run: () => void warmOffline((t) => showToast(t)) },
      { label: 'Undo', shortcut: kk('Z'), run: doUndo },
      { label: 'Redo', shortcut: kk('Z', true), run: doRedo },
      ...TOOLS.map(([k, n]) => ({
        label: `Tool: ${n.replace(/ \(.*\)/, '')}`,
        shortcut: n.match(/\((.*)\)/)?.[1] || '',
        run: () => selectTool(k),
      })),
      ...SHAPES.map(([k, n]) => ({
        label: `Shape: ${n}`,
        shortcut: '',
        run: () => selectShape(k),
      })),
      { label: 'Zoom to fit', shortcut: 'F', run: fitView },
      { label: 'Reset zoom to 100%', shortcut: '0', run: resetZoom },
      { label: 'Canvas background and grid', shortcut: '', run: () => setBgPanelOpen((o) => !o) },
      { label: 'Toggle sidebar', shortcut: '', run: () => setSidebarOpen((o) => !o) },
      { label: 'Toggle light or dark', shortcut: '', run: toggleTheme },
      ...(inChristmasSeason()
        ? [
            {
              label: 'Christmas theme: on / off',
              shortcut: '',
              run: () => showToast(toggleChristmas() ? 'Merry Christmas! 🎄' : 'Christmas theme off'),
            },
          ]
        : []),
      { label: 'Copy selection', shortcut: kk('C'), run: () => copySelection(false) },
      { label: 'Cut selection', shortcut: kk('X'), run: () => copySelection(true) },
      { label: 'Paste', shortcut: kk('V'), run: pasteSelection },
      { label: 'Duplicate selection', shortcut: kk('D'), run: duplicateSelection },
      { label: 'Copy page to another notebook', shortcut: '', run: () => setCopyPageOpen(true) },
      { label: 'Show or hide page thumbnails', shortcut: '', run: () => setThumbsOpen((o) => !o) },
      { label: 'Export as PNG', shortcut: '', run: exportPng },
      { label: 'Export as PDF', shortcut: '', run: exportPdf },
      { label: 'Export whole notebook as PDF', shortcut: '', run: exportWholePdf },
      { label: 'Back up all notebooks', shortcut: '', run: backupAll },
      { label: 'Open a notebook or backup file', shortcut: '', run: restoreBackup },
      { label: 'Save notebook as a .solarscribe file', shortcut: '', run: exportNotebookFile },
      { label: 'Share notebook link', shortcut: '', run: () => void shareNotebook() },
      { label: 'Share notebook as QR code', shortcut: '', run: () => void shareNotebookQr() },
      {
        label: 'Copy handwriting recognition details',
        shortcut: '',
        run: () =>
          void navigator.clipboard
            ?.writeText(JSON.stringify(recogDebug, null, 1))
            .then(() => flashStatus('Copied. Paste it into a message to the developer'))
            .catch(() => flashStatus('Could not copy')),
      },
      { label: 'Safe graphics mode (fixes black areas)', shortcut: '', run: () => { location.href = location.pathname + '?safe=1'; } },
      { label: 'Pen settings (smoothing, eraser)', shortcut: '', run: () => setPenSettingsOpen((o) => !o) },
      { label: 'Keyboard shortcuts', shortcut: '?', run: () => setShortcutsOpen(true) },
      {
        label: 'Clear page',
        shortcut: '',
        run: () => {
          const { page } = getActiveMutators();
          pushUndoSnapshot();
          page.items = [];
          clearSelection();
          scheduleSave(true);
        },
      },
    ],
    [
      activePageIdx,
      addBlankPage,
      backupAll,
      exportNotebookFile,
      importBooks,
      shareNotebook,
      clearSelection,
      copySelection,
      createNewBook,
      doRedo,
      doUndo,
      duplicateSelection,
      exportPdf,
      exportPng,
      exportWholePdf,
      fitView,
      getActiveMutators,
      pasteSelection,
      pushUndoSnapshot,
      reorderPage,
      resetZoom,
      restoreBackup,
      scheduleSave,
      selectShape,
      selectTool,
      toggleTheme,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = shortcutKey(e);
      const mod = isMod(e) && !e.altKey;
      const t = e.target as HTMLElement;
      const isEditing = t.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(t.tagName);

      if (mod && k === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((o) => !o);
        return;
      }
      if (e.key === '?' && !isEditing) {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setShapeMenuOpen(false);
        setCmdPaletteOpen(false);
        setShortcutsOpen(false);
        setBgPanelOpen(false);
        setPenSettingsOpen(false);
        setExportMenuOpen(false);
        setCopyPageOpen(false);
        setContextMenu(null);
        clearSelection();
        return;
      }
      if (isEditing) return;

      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
        return;
      }
      if (mod && k === 'y' && !isMac) {
        e.preventDefault();
        doRedo();
        return;
      }
      if (mod && k === 'c') {
        e.preventDefault();
        copySelection(false);
        return;
      }
      if (mod && k === 'x') {
        e.preventDefault();
        copySelection(true);
        return;
      }
      if (mod && k === 'v') {
        e.preventDefault();
        pasteSelection();
        return;
      }
      if (mod && k === 'd') {
        e.preventDefault();
        duplicateSelection();
        return;
      }
      if (mod && k === 'a') {
        e.preventDefault();
        setTool('sel');
        const { page } = getActiveMutators();
        selectedItemsRef.current = [...page.items];
        selRef.current = selectedItemsRef.current[selectedItemsRef.current.length - 1] || null;
        dirtyRef.current = true;
        return;
      }
      if (mod && k === 's') {
        e.preventDefault();
        persistNow();
        flashStatus('Saved on this device');
        return;
      }
      if (k === 'l' && !mod && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setLibraryOpen((o) => !o);
        return;
      }
      if (k === ' ') {
        // Keep Space working for keyboard users on a focused button; a mouse-clicked button must not swallow pan.
        if (t.closest?.('button, a[href], summary, [role="button"]') && t.matches?.(':focus-visible')) return;
        spaceHeldRef.current = true;
        e.preventDefault();
        return;
      }
      if ((k === 'delete' || k === 'backspace') && selRef.current) {
        const { page } = getActiveMutators();
        pushUndoSnapshot();
        const gone = selectedItemsRef.current.length ? selectedItemsRef.current : [selRef.current];
        page.items = page.items.filter((i) => !gone.includes(i));
        clearSelection();
        scheduleSave(true);
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (k === 'e' && e.shiftKey) {
          e.preventDefault();
          const nextEm = prefsRef.current.em ? 0 : 1;
          const next = { ...prefsRef.current, em: nextEm };
          savePrefs(next);
          setPrefs(next);
          flashStatus(nextEm ? 'Eraser: touched part' : 'Eraser: whole item');
          return;
        }
        if (k === '[' || k === '{' || k === ']' || k === '}') {
          e.preventDefault();
          const dir = k === '[' || k === '{' ? -1 : 1;
          if (toolRef.current === 'er') {
            const steps = [4, 6, 8, 10, 14, 18, 24, 32, 44, 60];
            const idx = Math.max(0, steps.findIndex((v) => v >= prefsRef.current.es));
            const nextSize = steps[Math.max(0, Math.min(steps.length - 1, idx + dir))];
            const next = { ...prefsRef.current, es: nextSize };
            savePrefs(next);
            setPrefs(next);
            flashStatus(`Eraser size ${nextSize}`);
          } else {
            const idx = SIZES.indexOf(sizeRef.current as (typeof SIZES)[number]);
            setSize(SIZES[Math.max(0, Math.min(SIZES.length - 1, (idx < 0 ? 1 : idx) + dir))]);
          }
          return;
        }
        if (k === '0') {
          e.preventDefault();
          resetZoom();
          return;
        }
        if (k === 'f' && !e.shiftKey) {
          e.preventDefault();
          fitView();
          return;
        }
        if (selRef.current && k.startsWith('arrow')) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0;
          const dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0;
          pushUndoSnapshot();
          const moving = selectedItemsRef.current.length ? selectedItemsRef.current : [selRef.current];
          moving.forEach((i) => shiftItem(i, dx, dy));
          scheduleSave(true);
          return;
        }
        if (/^[0-9]$/.test(e.key)) {
          const n = Number(e.key);
          if (shapeMenuOpen) {
            selectShape(SHAPES[(n + 9) % 10][0]);
            e.preventDefault();
            return;
          }
          if (n >= 1 && n <= TOOLS.length) {
            selectTool(TOOLS[n - 1][0]);
            e.preventDefault();
            return;
          }
        }
        const keyMap: Record<string, ToolId | ShapeKind> = {
          v: 'sel',
          g: 'hand',
          p: 'pen',
          b: 'pen',
          h: 'hl',
          e: 'er',
          t: 'tx',
          s: 'shape',
          r: 'rect',
          o: 'ellipse',
          a: 'arrow',
          l: 'line',
        };
        if (keyMap[k]) {
          if (isShapeTool(keyMap[k])) selectShape(keyMap[k] as ShapeKind);
          else selectTool(keyMap[k] as ToolId);
          e.preventDefault();
          return;
        }
        if (k === '+' || k === '=') zoomBy(1.2);
        if (k === '-') zoomBy(1 / 1.2);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    clearSelection,
    copySelection,
    doRedo,
    doUndo,
    duplicateSelection,
    fitView,
    flashStatus,
    getActiveMutators,
    pasteSelection,
    persistNow,
    pushUndoSnapshot,
    resetZoom,
    scheduleSave,
    selectShape,
    selectTool,
    shapeMenuOpen,
    zoomBy,
  ]);

  const exportMenuSections: PopMenuSection[] = [
    {
      title: 'Export current page',
      items: [
        { label: 'Save page as PNG', onClick: exportPng },
        { label: 'Save page as PDF', onClick: exportPdf },
        { label: 'Share page as image', onClick: sharePage },
      ],
    },
    {
      title: 'Export whole notebook',
      items: [
        { label: 'All pages as one PDF', onClick: exportWholePdf },
        { label: 'All pages as separate PNGs', onClick: exportWholePng },
        { label: 'Save notebook as a file', hint: SOLARSCRIBE_EXT, onClick: exportNotebookFile },
        { label: 'Share notebook link', hint: 'no server', onClick: shareNotebook },
        { label: 'Share notebook as QR code', hint: 'small notebooks', onClick: shareNotebookQr },
        { label: 'Copy link for the desktop app', hint: 'solarscribe://', onClick: copyAppLink },
      ],
    },
    {
      title: 'Backup and restore',
      items: [
        { label: 'Back up everything', hint: SOLARSCRIBE_EXT, onClick: backupAll },
        {
          label: ssStore.folder && !ssStore.folderOk ? 'Resume folder backup' : 'Auto-backup to a folder',
          hint: 'try a Drive or iCloud folder',
          onClick: async () => {
            if (!ssStore.folderSupported) {
              flashStatus('Folder backup needs Chrome or Edge');
              return;
            }
            try {
              if (!(ssStore.folder && !ssStore.folderOk && (await ssStore.reconnectFolder()))) await ssStore.pickFolder();
              const ok = await ssStore.backupNow(JSON.stringify(stateRef.current));
              if (ok) showToast('Auto-backup is on. Tip: choose a folder inside Google Drive, iCloud Drive, OneDrive or Dropbox and your notes sync between your devices.', undefined, undefined, 9000);
              else flashStatus('Could not write to folder');
            } catch {
              // canceled
            }
          },
        },
        {
          label: (() => {
            try {
              return localStorage.getItem(SYNC_KEY) === '1' ? 'Turn off folder sync' : 'Sync notebooks with a folder';
            } catch {
              return 'Sync notebooks with a folder';
            }
          })(),
          hint: 'two-way, between devices',
          onClick: toggleFolderSync,
        },
        { label: 'Open a notebook or backup file', hint: SOLARSCRIBE_EXT, onClick: restoreBackup },
      ],
    },
  ];

  const copyPageSections: PopMenuSection[] = [
    {
      title: 'Copy this page to',
      items: [
        ...state.books.map((b) => ({
          label: (b.name || 'Untitled') + (b.id === activeBook.id ? ' (this notebook)' : ''),
          onClick: () => copyPageToBook(b),
        })),
        { label: 'A new notebook', onClick: () => copyPageToBook(null) },
      ],
    },
  ];

  const shortcutsList: [string, string][] = [
    ['1 to 7', 'Select, hand, pen, highlighter, eraser, text, shapes'],
    [kk('K'), 'Command palette'],
    [`${kk('Z')} / ${kk('Z', true)}`, 'Undo / redo'],
    ['Space + drag', 'Pan canvas'],
    [`${kk('C')} / ${kk('X')} / ${kk('V')}`, 'Copy / cut / paste selection'],
    [kk('D'), 'Duplicate selection'],
    [`${isMac ? '⌘' : 'Ctrl'} or Shift + click`, 'Add to selection'],
    ['Alt + drag', 'Drag a copy of selection'],
    [`Pinch or ${zm}-scroll`, 'Zoom'],
    ['Hold pen still', 'Snap a line or shape'],
    ['Shift + E', 'Eraser: touched part / whole item'],
    ['[ and ]', 'Smaller / larger pen or eraser'],
    ['Shift + drag shape', 'Square, circle, or 15° line'],
    ['0 / F', 'Zoom 100% / fit to content'],
    ['Hold favourite', 'Save current pen preset'],
    ['?', 'Shortcuts sheet'],
  ];

  const recTime = activeBook.time || newVisitTime();
  const notebookTimeText = fmtDuration(recTime.total);
  const visitTimeText = `This visit ${fmtDuration(recTime.cur)}${
    recTime.prev ? ` · Last ${fmtDuration(recTime.prev)}` : ''
  }`;
  void timeTick;

  const isDarkCanvas = darkBg(activePage.bg, isDarkAppTheme(theme));
  const inkHex = isDarkCanvas ? '#f5f5f7' : '#1d1d1f';
  const showEmptyHint = hydrated && activePage.items.length === 0 && !activePage.pdfImage && !editingText;

  return (
    <div id="app" data-theme={theme} className="flex h-full w-full overflow-hidden bg-[var(--bg)] md:p-2.5">
      <a
        href="#c"
        className="ss-skip"
        onClick={(e) => {
          e.preventDefault();
          canvasRef.current?.focus();
        }}
      >
        Skip to the canvas
      </a>
      <Sidebar
        books={state.books}
        currentBookId={activeBook.id}
        open={sidebarOpen}
        isOverlay={isOverlay}
        isDark={isDarkAppTheme(theme)}
        notebookTimeText={notebookTimeText}
        visitTimeText={visitTimeText}
        footerMessage={footerMsg}
        onSelectBook={selectBook}
        onNewBook={createNewBook}
        onDeleteBook={deleteBook}
        onOpenLibrary={() => setLibraryOpen(true)}
        trash={state.trash || []}
        onRestoreBook={restoreFromTrash}
        onPurgeBook={purgeFromTrash}
        onImportPdf={handleImportPdf}
        onCloseSidebar={() => setSidebarOpen(false)}
        onToggleTheme={toggleTheme}
      />

      <main
        id="m"
        ref={mainRef}
        data-tool={tool}
        data-page={`${activePageIdx + 1}/${activeBook.pages.length}`}
        data-zoom={`${Math.round(activePage.view.z * 100)}%`}
        className="relative flex-1 min-w-0 h-full overflow-hidden bg-[var(--cv)] md:rounded-[24px] md:border md:border-[var(--bd)] md:shadow-[0_2px_12px_rgba(0,0,0,0.04)]"
      >
        <TopBar
          bookName={activeBook.name}
          statusText={online ? statusText : `${statusText} · Offline`}
          canUndo={undoCount > 0}
          canRedo={redoCount > 0}
          isDark={isDarkAppTheme(theme)}
          cmdShortcut={kk('K')}
          undoShortcut={kk('Z')}
          redoShortcut={isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z'}
          onChangeName={(name) => {
            activeBook.name = name;
            scheduleSave(true);
          }}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          onUndo={doUndo}
          onRedo={doRedo}
          onOpenBgPanel={() => {
            setExportMenuOpen(false);
            setCopyPageOpen(false);
            setThumbsOpen(false);
            setBgPanelOpen((o) => !o);
          }}
          onOpenCmdPalette={() => setCmdPaletteOpen(true)}
          onToggleTheme={toggleTheme}
          onOpenExportMenu={() => {
            setBgPanelOpen(false);
            setCopyPageOpen(false);
            setThumbsOpen(false);
            setExportMenuOpen((o) => !o);
          }}
        />

        <div className="relative h-full w-full overflow-hidden">
          <canvas
            id="c"
            tabIndex={-1}
            ref={canvasRef}
            data-testid="whiteboard-canvas"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onPointerLeave={() => {
              if (eHoverRef.current) {
                eHoverRef.current = null;
                dirtyRef.current = true;
              }
            }}
            onDoubleClick={(e) => {
              const cv = canvasRef.current;
              if (!cv) return;
              const r = cv.getBoundingClientRect();
              const w = toWorld(e.clientX, e.clientY, r.left, r.top, activePage.view);
              const it = pickItem(activePage.items, w, activePage.view.z, 't') as TextItem | null;
              if (it) {
                it.hide = 1;
                setEditingText({ item: it, isNew: false });
                dirtyRef.current = true;
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              const cv = canvasRef.current;
              if (!cv) return;
              const r = cv.getBoundingClientRect();
              const w = toWorld(e.clientX, e.clientY, r.left, r.top, activePage.view);
              const hitIt = pickItem(activePage.items, w, activePage.view.z);
              if (hitIt && !selectedItemsRef.current.includes(hitIt)) {
                selRef.current = hitIt;
                selectedItemsRef.current = hitIt.gid
                  ? activePage.items.filter((q) => q.gid === hitIt.gid)
                  : [hitIt];
                dirtyRef.current = true;
              }
              setContextMenu({
                x: e.clientX - r.left,
                y: e.clientY - r.top,
                item: hitIt,
                world: w,
              });
            }}
            style={{
              // The var()s are only defined while the Christmas theme is on; otherwise the plain cursors apply.
              cursor:
                tool === 'hand'
                  ? 'grab'
                  : tool === 'tx'
                    ? 'text'
                    : 'var(--ss-cur-draw, crosshair)',
            }}
            key={ll ? 'ink-ll' : 'ink-sync'}
            data-ll={ll ? '1' : '0'}
            className="absolute inset-0 w-full h-full touch-none select-none"
          />

          {showEmptyHint && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <p className="text-[14px] font-medium text-[var(--mu)] select-none">
                Pick the pen and start writing
              </p>
            </div>
          )}

          {editingText && (
            <TextEditorOverlay
              item={editingText.item}
              isNew={editingText.isNew}
              view={activePage.view}
              inkHex={inkHex}
              canvasWidth={canvasRef.current?.clientWidth || 1000}
              canvasHeight={canvasRef.current?.clientHeight || 700}
              onCommit={(next, isNew) => {
                const { page } = getActiveMutators();
                if (!next) {
                  if (!isNew) {
                    pushUndoSnapshot();
                    page.items = page.items.filter((i) => i !== editingText.item);
                    clearSelection();
                  }
                } else {
                  curFontRef.current = next.f || 'sans';
                  curFontSizeRef.current = next.z || 24;
                  if (isNew) {
                    pushUndoSnapshot();
                    page.items.push(next);
                  } else {
                    pushUndoSnapshot();
                    Object.assign(editingText.item, next);
                  }
                }
                editingText.item.hide = 0;
                setEditingText(null);
                scheduleSave(true);
              }}
            />
          )}

          <Toolbar
            activeTool={tool}
            lastShape={lastShape}
            color={color}
            size={size}
            shapeMenuOpen={shapeMenuOpen}
            eraserModePart={!!prefs.em}
            eraserSize={prefs.es || 10}
            favorites={prefs.fav}
            onSelectTool={selectTool}
            onSelectShape={selectShape}
            onSelectColor={selectColor}
            onOpenCustomColor={() => setColorWheelMode('ink')}
            onInsertImage={handleInsertImage}
            onGroupSelected={groupSelection}
            onSelectSize={setSize}
            onUseFavorite={(idx, shift) => {
              const fav = prefs.fav[idx];
              if (!fav || shift) {
                const nextFav = [...prefs.fav];
                nextFav[idx] = { t: tool === 'hl' ? 'hl' : 'pen', c: color, s: size };
                const next = { ...prefs, fav: nextFav };
                savePrefs(next);
                setPrefs(next);
                flashStatus(`Saved favourite pen ${idx + 1}`);
                return;
              }
              setColor(fav.c);
              setSize(fav.s);
              selectTool(fav.t);
            }}
            onSaveFavorite={(idx) => {
              const nextFav = [...prefs.fav];
              nextFav[idx] = { t: tool === 'hl' ? 'hl' : 'pen', c: color, s: size };
              const next = { ...prefs, fav: nextFav };
              savePrefs(next);
              setPrefs(next);
              flashStatus(`Saved favourite pen ${idx + 1}`);
            }}
            onOpenPenSettings={() => setPenSettingsOpen((o) => !o)}
            onSetEraserPart={(part) => {
              const next = { ...prefs, em: part ? 1 : 0 };
              savePrefs(next);
              setPrefs(next);
            }}
            prefs={prefs}
            onUpdatePrefs={(patch, msg) => {
              const next = { ...prefs, ...patch };
              savePrefs(next);
              setPrefs(next);
              if (msg) flashStatus(msg);
            }}
            toolMenu={toolMenu}
            brush={prefs.br || 'fn'}
            laserColor={prefs.lc || '#ff3b30'}
            styleBase={styleBase}
            onBrush={(br) => {
              const next = { ...prefs, br };
              savePrefs(next);
              setPrefs(next);
            }}
            onLaserColor={(lc) => {
              const next = { ...prefs, lc };
              savePrefs(next);
              setPrefs(next);
            }}
            onCloseMenu={closeToolMenu}
            onChangeStyle={changeStyle}
            onRestyle={restyle}
            onSetEraserSize={(es) => {
              const next = { ...prefs, es };
              savePrefs(next);
              setPrefs(next);
            }}
          />

          <PageRail
            bookId={activeBook.id}
            pages={activeBook.pages}
            rev={saveRev}
            activePage={activePageIdx}
            zoom={activePage.view.z}
            thumbsOpen={thumbsOpen}
            isFullscreen={isFullscreen}
            onGoPage={goPage}
            onToggleThumbs={() => {
              setBgPanelOpen(false);
              setExportMenuOpen(false);
              setCopyPageOpen(false);
              setThumbsOpen((v) => {
                const next = !v;
                try {
                  localStorage.setItem('solarscribe-thumbs', next ? '1' : '0');
                } catch {
                  // ignore
                }
                return next;
              });
            }}
            onAddPage={addBlankPage}
            onRemovePage={removeCurrentPage}
            onCopyPage={() => {
              setBgPanelOpen(false);
              setExportMenuOpen(false);
              setCopyPageOpen((o) => !o);
            }}
            onZoomOut={() => zoomBy(1 / 1.2)}
            onZoomReset={resetZoom}
            onZoomIn={() => zoomBy(1.2)}
            onFitView={fitView}
            onToggleFullscreen={async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              } catch {
                flashStatus('Fullscreen is not available here');
              }
            }}
            onReorderPage={reorderPage}
            onAddImagePages={handleAddImagePages}
          />

          {/* Popovers with fluid enter/exit transitions */}
          <AnimatedPresence show={bgPanelOpen}>
            {({ exiting, finishExit }) => (
              <BackgroundPanel
                bg={activePage.bg || { c: 'auto', p: 'dots' }}
                theme={theme}
                onSelectTheme={setAppearance}
                exiting={exiting}
                onExited={finishExit}
                onUpdateBg={(patch: Partial<PageBackground>) => {
                  const { page } = getActiveMutators();
                  page.bg = { ...(page.bg || { c: 'auto', p: 'dots' }), ...patch };
                  applyCanvasThemeVars(page.bg.c || 'auto', isDarkAppTheme(theme));
                  scheduleSave(true);
                }}
                onAutoThemeFromColor={(hex) => {
                  const d = parseInt(hex.slice(1), 16);
                  const lum = (0.299 * (d >> 16) + 0.587 * ((d >> 8) & 255) + 0.114 * (d & 255)) / 255;
                  const want = lum < 0.5 ? 'dark' : 'light';
                  if (theme === 'solar' && canUseSolarAppearance(activePage.bg)) return;
                  if (theme !== want) setAppearance(want);
                }}
                onOpenCustomBgColor={() => setColorWheelMode('bg')}
                onUploadPhoto={handleUploadBgPhoto}
                onClose={() => setBgPanelOpen(false)}
              />
            )}
          </AnimatedPresence>

          <AnimatedPresence show={penSettingsOpen}>
            {({ exiting, finishExit }) => (
              <PenSettingsPanel
                prefs={prefs}
                exiting={exiting}
                onExited={finishExit}
                onUpdatePrefs={(patch, msg) => {
                  const next = { ...prefs, ...patch };
                  savePrefs(next);
                  setPrefs(next);
                  if (msg) flashStatus(msg);
                }}
                onUseFavorite={(idx) => {
                  const fav = prefs.fav[idx];
                  if (!fav) {
                    const nextFav = [...prefs.fav];
                    nextFav[idx] = { t: tool === 'hl' ? 'hl' : 'pen', c: color, s: size };
                    const next = { ...prefs, fav: nextFav };
                    savePrefs(next);
                    setPrefs(next);
                    flashStatus(`Saved favourite pen ${idx + 1}`);
                    return;
                  }
                  setColor(fav.c);
                  setSize(fav.s);
                  selectTool(fav.t);
                  setPenSettingsOpen(false);
                }}
                onSaveFavorite={(idx) => {
                  const nextFav = [...prefs.fav];
                  nextFav[idx] = { t: tool === 'hl' ? 'hl' : 'pen', c: color, s: size };
                  const next = { ...prefs, fav: nextFav };
                  savePrefs(next);
                  setPrefs(next);
                  flashStatus(`Saved favourite pen ${idx + 1}`);
                }}
                onClose={() => setPenSettingsOpen(false)}
              />
            )}
          </AnimatedPresence>

          <AnimatedPresence show={exportMenuOpen}>
            {({ exiting, finishExit }) => (
              <PopMenu
                id="exm"
                sections={exportMenuSections}
                anchorSelector="#exb"
                exiting={exiting}
                onExited={finishExit}
                onClose={() => setExportMenuOpen(false)}
              />
            )}
          </AnimatedPresence>

          <AnimatedPresence show={copyPageOpen}>
            {({ exiting, finishExit }) => (
              <PopMenu
                id="cpm"
                sections={copyPageSections}
                anchorSelector="#pgcopy"
                exiting={exiting}
                onExited={finishExit}
                onClose={() => setCopyPageOpen(false)}
              />
            )}
          </AnimatedPresence>

          <AnimatedPresence show={!!colorWheelMode}>
            {({ exiting, finishExit }) => (
              <ColorWheelModal
                initialHex={
                  colorWheelMode === 'ink'
                    ? /^#/.test(color)
                      ? color
                      : '#ff982e'
                    : activePage.bg?.c && /^#/.test(activePage.bg.c)
                    ? activePage.bg.c
                    : '#ffffff'
                }
                exiting={exiting}
                onExited={finishExit}
                onChangeColor={(hex) => {
                  if (colorWheelMode === 'ink') {
                    selectColor(hex);
                  } else {
                    const { page } = getActiveMutators();
                    page.bg = { ...(page.bg || { c: 'auto', p: 'dots' }), c: hex, alt: undefined, custom: true };
                    applyCanvasThemeVars(hex, isDarkAppTheme(theme));
                    scheduleSave(true);
                  }
                }}
                onClose={() => setColorWheelMode(null)}
              />
            )}
          </AnimatedPresence>

          {contextMenu && (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              item={contextMenu.item}
              selectedCount={selectedItemsRef.current.length}
              canGroup={selectedItemsRef.current.length > 1}
              canPaste={!!clipRef.current?.length}
              onChangeColor={(c) => {
                if (contextMenu.item) {
                  if (contextMenu.item.t !== 'img') {
                    pushUndoSnapshot();
                    contextMenu.item.c = c;
                    scheduleSave(true);
                  }
                } else {
                  selectColor(c);
                }
              }}
              onOpenCustomColor={() => setColorWheelMode('ink')}
              onChangeTextFont={(f) => {
                if (contextMenu.item?.t === 't') {
                  pushUndoSnapshot();
                  contextMenu.item.f = f;
                  scheduleSave(true);
                }
              }}
              onChangeTextSize={(delta) => {
                if (contextMenu.item?.t === 't') {
                  pushUndoSnapshot();
                  contextMenu.item.z = Math.max(12, Math.min(96, contextMenu.item.z + delta));
                  scheduleSave(true);
                }
              }}
              onEditText={() => {
                if (contextMenu.item?.t === 't') {
                  contextMenu.item.hide = 1;
                  setEditingText({ item: contextMenu.item, isNew: false });
                  dirtyRef.current = true;
                }
              }}
              onDuplicate={duplicateSelection}
              onCopy={() => copySelection(false)}
              onCut={() => copySelection(true)}
              onGroup={groupSelection}
              onPaste={pasteSelection}
              onDelete={() => {
                if (!contextMenu.item) return;
                const { page } = getActiveMutators();
                pushUndoSnapshot();
                page.items = page.items.filter((i) => i !== contextMenu.item);
                clearSelection();
                scheduleSave(true);
              }}
              onClose={() => setContextMenu(null)}
            />
          )}
        </div>
      {libraryOpen && (
          <Library
            books={state.books}
            activeId={state.cur}
            rev={saveRev}
            onOpen={(id) => {
              selectBook(id);
              setLibraryOpen(false);
            }}
            onNew={() => {
              createNewBook();
              setLibraryOpen(false);
            }}
            onTogglePin={togglePin}
            onClose={() => setLibraryOpen(false)}
          />
        )}
      </main>

      <AnimatedPresence show={cmdPaletteOpen}>
        {({ exiting, finishExit }) => (
          <CommandPalette
            commands={commands}
            exiting={exiting}
            onExited={finishExit}
            onClose={() => setCmdPaletteOpen(false)}
          />
        )}
      </AnimatedPresence>

      <AnimatedPresence show={shortcutsOpen}>
        {({ exiting, finishExit }) => (
          <ShortcutsModal
            shortcuts={shortcutsList}
            exiting={exiting}
            onExited={finishExit}
            onClose={() => setShortcutsOpen(false)}
          />
        )}
      </AnimatedPresence>

      {qr && <QrDialog svg={qr.svg} title={qr.title} onClose={() => setQr(null)} />}
      {toast && (
        <div
          id="ss-toast"
          role="status"
          className="ss-surface fixed left-1/2 -translate-x-1/2 bottom-[76px] max-md:bottom-[114px] z-50 flex items-center gap-2.5 max-w-[min(92vw,480px)] px-4 py-2 rounded-full text-[var(--fg)] text-[13px] font-medium"
        >
          <span>{toast.message}</span>
          {toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onAction;
                setToast(null);
                fn?.();
              }}
              className="px-3 py-1 rounded-full bg-[var(--ac)] text-white text-[12px] font-semibold cursor-pointer"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
