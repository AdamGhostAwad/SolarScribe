/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import { Dropdown, Switch } from './Dropdown';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CanvasItem,
  CommandEntry,
  FontKey,
  PageBackground,
  PatternKind,
  Prefs,
} from '../types/solarscribe';
import { SSMotion } from '../utils/motion';
import { offlineReady, warmOffline } from '../utils/offline';
import { inChristmasSeason, setChristmas, useXmas } from '../utils/christmas';
import {
  AppTheme,
  COLS,
  FD,
  FDL,
  HANDWRITING_FONTS,
  isDarkAppTheme,
  PATS,
  PRE,
  SPACINGS,
  canUseSolarDarkAppearance,
  canUseSolarAppearance,
} from '../utils/theme';

interface ExitProps {
  exiting?: boolean;
  onExited?: () => void;
}

/* 1. Canvas Background & Grid Panel */
interface BgPanelProps extends ExitProps {
  bg: PageBackground;
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  onUpdateBg: (patch: Partial<PageBackground>) => void;
  onAutoThemeFromColor: (hex: string) => void;
  onOpenCustomBgColor: () => void;
  onUploadPhoto: (file: File) => void;
  onClose: () => void;
}

/** Pins a top-right panel's right edge to its trigger so it never drifts from the button. */
function useAnchorRight(ref: React.RefObject<HTMLElement | null>, selector: string) {
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current;
      const a = document.querySelector(selector);
      const p = el?.offsetParent as HTMLElement | null;
      if (!el || !a || !p) return;
      const ar = a.getBoundingClientRect();
      if (!ar.width) return;
      const pr = p.getBoundingClientRect();
      el.style.right = `${Math.max(8, pr.right - ar.right)}px`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [ref, selector]);
}

export const BackgroundPanel: React.FC<BgPanelProps> = ({
  bg,
  theme,
  onSelectTheme,
  exiting = false,
  onExited,
  onUpdateBg,
  onAutoThemeFromColor,
  onOpenCustomBgColor,
  onUploadPhoto,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  useAnchorRight(panelRef, '#bgb');
  const photoRef = useRef<HTMLInputElement>(null);
  const activeColor = bg.c || 'auto';
  const activePattern = bg.p || 'dots';
  const activeSpacing = bg.s || 28;
  const isDark = isDarkAppTheme(theme);
  const solarAllowed = canUseSolarAppearance(bg);
  const solarDarkAllowed = canUseSolarDarkAppearance(bg);
  const xmas = useXmas();

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = panelRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: -8, scale: 0.95, origin: 'top right', duration: 0.28 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current?.(), { y: -6, scale: 0.96, duration: 0.18 });
    }
  }, [exiting]);

  useEffect(() => {
    const el = panelRef.current;
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (el && !el.contains(target) && !target.closest('#bgb') && !target.closest('#cp')) {
        onClose();
      }
    };
    const timer = window.setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);

  return (
    <div
      id="bp"
      ref={panelRef}
      role="dialog"
      aria-label="Canvas background and grid"
      className={`ss-surface ss-anim absolute z-30 top-[62px] max-md:top-[52px] right-[68px] max-md:right-[60px] w-[276px] max-w-[calc(100%-80px)] max-h-[calc(100%-144px)] max-md:max-h-[calc(100%-174px)] overflow-y-auto ss-scroll rounded-[24px] p-3 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-col gap-2">
        <div>
          <div className="text-[11px] font-semibold text-[var(--mu)] pb-1.5">Appearance</div>
          <div className="grid grid-cols-2 gap-1">
            {([
              ['light', 'Light', '#ffffff'],
              ['dark', 'Dark', '#1c1c1e'],
              ['solar', 'Solar', 'linear-gradient(135deg,#ffe45c,#ff982e,#ff5f4b,#553be8)'],
              ['solar-dark', 'Solar dark', 'linear-gradient(135deg,#594018,#713524,#352957)'],
            ] as [AppTheme, string, string][]).map(([value, label, swatch]) => {
              const disabled =
                (value === 'solar' && !solarAllowed) || (value === 'solar-dark' && !solarDarkAllowed);
              return (
                <button
                  key={value}
                  type="button"
                  title={
                    disabled
                      ? value === 'solar'
                        ? 'Solar is available with Auto or White / Black backgrounds'
                        : 'Solar dark is available with the Auto background'
                      : `${label} appearance`
                  }
                  aria-label={`${label} appearance`}
                  aria-pressed={theme === value}
                  disabled={disabled}
                  onClick={() => onSelectTheme(value)}
                  className={`ss-focus flex items-center gap-2 rounded-[12px] px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                    disabled
                      ? 'cursor-not-allowed opacity-45'
                      : `cursor-pointer ${theme === value ? 'bg-[var(--sel)] text-[var(--ac-text)]' : 'text-[var(--fg)] hover:bg-[var(--sel)]'}`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 shrink-0 rounded-full border border-[color-mix(in_srgb,var(--fg)_32%,transparent)]"
                    style={{ background: swatch }}
                  />
                  {label}
                </button>
              );
            })}
          </div>
          {inChristmasSeason() && (
            <button
              type="button"
              role="switch"
              aria-checked={xmas}
              title={xmas ? 'Turn the Christmas theme off' : 'Turn the Christmas theme on'}
              aria-label="Christmas theme"
              onClick={() => setChristmas(!xmas)}
              className={`ss-focus mt-1 w-full flex items-center justify-between gap-2 rounded-[12px] px-2 py-1.5 text-left text-[11px] font-medium cursor-pointer transition-colors ${
                xmas ? 'bg-[var(--sel)] text-[var(--ac-text)]' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0 rounded-full border border-[color-mix(in_srgb,var(--fg)_32%,transparent)]"
                  style={{ background: 'conic-gradient(#d62839 0% 33%, #ffffff 33% 50%, #1b9a55 50% 83%, #ffffff 83% 100%)' }}
                />
                Christmas theme
              </span>
              <span className="text-[10.5px] text-[var(--mu)]">{xmas ? 'On' : 'Off'}</span>
            </button>
          )}
        </div>

        <div className="pt-1.5 border-t border-[var(--bd)]">
          <div className="text-[11px] font-semibold text-[var(--mu)] pb-1.5">Page background</div>
          <div className="flex items-center justify-between gap-1 py-0.5">
            {PRE.map(([c, label, lightHex, darkHex]) => {
              const target = c === 'auto' ? 'auto' : isDark ? darkHex : lightHex;
              const active =
                c === 'auto'
                  ? activeColor === 'auto'
                  : activeColor.toLowerCase() === lightHex || activeColor.toLowerCase() === darkHex;
              return (
                <button
                  key={c}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  onClick={(e) => {
                    SSMotion.springTap(e.currentTarget);
                    if (c === 'auto') {
                      onUpdateBg({ c: 'auto', alt: undefined, custom: false });
                    } else {
                      onUpdateBg({ c: target, alt: isDark ? lightHex : darkHex, custom: false });
                      onAutoThemeFromColor(target);
                    }
                  }}
                  style={{
                    background: `linear-gradient(135deg, ${lightHex} 50%, ${darkHex} 50%)`,
                  }}
                  className={`ss-focus relative w-[22px] h-[22px] rounded-full shrink-0 cursor-pointer transition-transform duration-200 ${
                    active
                      ? 'ring-2 ring-[var(--ac)] ring-offset-2 ring-offset-[var(--cv)] scale-105'
                      : 'shadow-[inset_0_0_0_1px_rgba(128,128,128,0.35)] hover:scale-110'
                  }`}
                >
                  {c === 'auto' && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 grid place-items-center text-[8px] font-bold tracking-tight text-white drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.85)]"
                    >
                      A
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              title="Custom colour"
              aria-label="Custom colour"
              onClick={onOpenCustomBgColor}
              className="ss-focus w-[22px] h-[22px] rounded-full shrink-0 p-[2.5px] grid place-items-center cursor-pointer hover:scale-110 transition-transform duration-200"
              style={{
                background: 'var(--brand-spectrum)',
              }}
            >
              <span className="w-full h-full rounded-full bg-[var(--cv)] block border border-[var(--bd)]" />
            </button>
          </div>
        </div>

        <div className="pt-1.5 border-t border-[var(--bd)]">
          <div className="text-[11px] font-semibold text-[var(--mu)] pb-1.5">Photo background</div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="ss-focus px-3 py-1.5 rounded-[15px] bg-[var(--sel)] hover:bg-[var(--bd)] text-[var(--fg)] text-[12px] font-medium cursor-pointer transition-colors active:scale-95"
            >
              {bg.image ? 'Replace photo' : 'Upload photo'}
            </button>
            {bg.image && (
              <>
                <button
                  type="button"
                  onClick={() => onUpdateBg({ image: undefined })}
                  className="ss-focus px-3 py-1.5 rounded-[15px] bg-[var(--sel)] hover:bg-[var(--bd)] text-[#ff453a] text-[12px] font-medium cursor-pointer transition-colors active:scale-95"
                >
                  Remove
                </button>
                <input
                  type="range"
                  min={0.08}
                  max={1}
                  step={0.04}
                  value={bg.imageOpacity == null ? 0.28 : bg.imageOpacity}
                  onChange={(e) => onUpdateBg({ imageOpacity: Number(e.target.value) })}
                  title="Photo visibility"
                  aria-label="Photo visibility"
                  className="w-[74px] accent-[var(--ac)] cursor-pointer"
                />
              </>
            )}
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onUploadPhoto(f);
              }}
            />
          </div>
        </div>

        <div className="pt-1.5 border-t border-[var(--bd)]">
          <div className="text-[11px] font-semibold text-[var(--mu)] pb-1.5">Pattern</div>
          <div className="grid grid-cols-3 gap-1">
            {PATS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={(e) => {
                  SSMotion.springTap(e.currentTarget);
                  onUpdateBg({ p: k as PatternKind });
                }}
                className={`ss-focus py-1.5 px-1 rounded-[15px] text-[12px] font-medium cursor-pointer transition-colors duration-200 ${
                  activePattern === k
                    ? 'bg-[var(--ac)] text-white'
                    : 'bg-[var(--sel)] text-[var(--fg)] hover:bg-[var(--bd)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1.5 border-t border-[var(--bd)]">
          <div className="text-[11px] font-semibold text-[var(--mu)] pb-1.5">Spacing</div>
          <div className="grid grid-cols-3 gap-1">
            {SPACINGS.map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={(e) => {
                  SSMotion.springTap(e.currentTarget);
                  onUpdateBg({ s: val });
                }}
                className={`ss-focus py-1.5 px-1 rounded-[15px] text-[12px] font-medium cursor-pointer transition-colors duration-200 ${
                  activeSpacing === val
                    ? 'bg-[var(--ac)] text-white'
                    : 'bg-[var(--sel)] text-[var(--fg)] hover:bg-[var(--bd)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. Pen Settings Panel */
interface PenSettingsPanelProps extends ExitProps {
  prefs: Prefs;
  /** Phones keep the four favourite pens here, because the toolbar has no room for them. */
  onUseFavorite?: (idx: number) => void;
  onSaveFavorite?: (idx: number) => void;
  onUpdatePrefs: (patch: Partial<Prefs>, feedback?: string) => void;
  onClose: () => void;
}

export const PenSettingsPanel: React.FC<PenSettingsPanelProps> = ({
  prefs,
  onUseFavorite,
  onSaveFavorite,
  exiting = false,
  onExited,
  onUpdatePrefs,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ right: number; bottom: number } | null>(null);
  const [replacing, setReplacing] = useState(false);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useLayoutEffect(() => {
    const anchor = document.getElementById('pst');
    const main = anchor?.closest<HTMLElement>('#m');
    const toolbar = document.getElementById('tb');
    if (!anchor || !main || !toolbar) return;

    const updatePosition = () => {
      const anchorRect = anchor.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      const toolbarRect = toolbar.getBoundingClientRect();
      const panelWidth = Math.min(312, mainRect.width - 24);
      const maxRight = Math.max(12, mainRect.width - panelWidth - 12);
      setPosition({
        right: Math.min(maxRight, Math.max(12, mainRect.right - anchorRect.left + 10)),
        bottom: Math.max(12, mainRect.bottom - toolbarRect.top + 10),
      });
    };

    updatePosition();
    const resizeObserver = new ResizeObserver(updatePosition);
    resizeObserver.observe(anchor);
    resizeObserver.observe(main);
    resizeObserver.observe(toolbar);
    window.addEventListener('resize', updatePosition);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, []);

  useEffect(() => {
    const el = panelRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: 12, scale: 0.94, origin: 'bottom center', duration: 0.28 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current?.(), { y: 10, scale: 0.95, duration: 0.18 });
    }
  }, [exiting]);

  useEffect(() => {
    const el = panelRef.current;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (el && !el.contains(t) && !t.closest('#pst') && !t.closest('.ss-dd-list')) onClose();
    };
    const timer = window.setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);

  return (
    <div
      style={
        position
          ? { right: position.right, bottom: position.bottom }
          : { right: 12, bottom: 72, visibility: 'hidden' }
      }
      className={`absolute z-30 w-[312px] max-w-[calc(100%-24px)] ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        id="pps"
        ref={panelRef}
        role="dialog"
        aria-label="Pen settings"
        className="ss-surface ss-anim w-full max-h-[min(72vh,600px)] overflow-y-auto ss-scroll rounded-[24px] p-4"
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <section aria-label="Pen style" className="flex flex-col gap-1.5">
            <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">Pen style</h3>
            <div role="radiogroup" aria-label="Pen style" className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['fn', 'Smooth ink'],
                  ['ink', 'Classic'],
                  ['pc', 'Pencil'],
                  ['mk', 'Marker'],
                ] as [string, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={prefs.br === k}
                  onClick={() => onUpdatePrefs({ br: k })}
                  className={`ss-focus h-8 rounded-[10px] text-[12.5px] font-medium cursor-pointer ${
                    prefs.br === k ? 'bg-[var(--ac)] text-white' : 'bg-[var(--sel)] text-[var(--fg)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="mt-1 flex flex-col gap-1 text-[var(--fg)] font-medium">
              <span className="flex justify-between">
                <span>Ink smoothing</span>
                <span className="ss-mono text-[var(--mu)]">{Math.round(prefs.sm * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(prefs.sm * 100)}
                onChange={(e) => onUpdatePrefs({ sm: Number(e.target.value) / 100 })}
                className="accent-[var(--ac)] cursor-pointer"
              />
            </label>
          </section>

          <section aria-label="While drawing" className="flex flex-col gap-2 pt-2 border-t border-[var(--bd)]">
            <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">While drawing</h3>
            {(
              [
                ['Auto-shape', 'Hold still to snap lines and circles', 'as', undefined],
                ['Palm rejection', 'Ignore touches while the pen is near', 'pm', undefined],
                ['Two-finger tap to undo', 'Three fingers to redo', 'tg', undefined],
                ['Scribble to erase', 'Scratch over ink to remove it', 'sc', ['Scribble to erase on', 'Scribble to erase off']],
                ['Auto-convert to text', 'Pause after writing', 'ac', ['Auto-convert on: pause after writing', 'Auto-convert off']],
              ] as [string, string, 'as' | 'pm' | 'tg' | 'sc' | 'ac', string[] | undefined][]
            ).map(([label, hint, key, msg]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <span className="flex flex-col leading-tight">
                  <span className="font-medium text-[var(--fg)]">{label}</span>
                  <span className="text-[11.5px] text-[var(--mu)]">{hint}</span>
                </span>
                <Switch
                  label={label}
                  checked={!!prefs[key]}
                  onChange={(v) => onUpdatePrefs({ [key]: v ? 1 : 0 } as Partial<Prefs>, msg ? msg[v ? 0 : 1] : undefined)}
                />
              </div>
            ))}
            <Dropdown
              label="Ink speed"
              value={(prefs.ll || 'auto') as string}
              options={[
                { value: 'auto', label: 'Automatic (recommended)' },
                { value: 'on', label: 'Fastest (can darken big windows on some PCs)' },
                { value: 'off', label: 'Compatible (slightly slower)' },
              ]}
              onChange={(v) => onUpdatePrefs({ ll: v as string })}
            />
          </section>

          <section aria-label="Converted text" className="flex flex-col gap-1.5 pt-2 border-t border-[var(--bd)]">
            <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">Converted text</h3>
            <Dropdown
              label="Converted-text font"
              value={(prefs.af || 'indie') as string}
              options={HANDWRITING_FONTS.map((k) => ({ value: k as string, label: FDL.find((f) => f[0] === k)?.[1] || k, fontFamily: FD[k] }))}
              onChange={(v) => onUpdatePrefs({ af: v as FontKey })}
            />
          </section>

          {onUseFavorite && onSaveFavorite && (
            <section aria-label="Favourite pens" className="md:hidden flex flex-col gap-1.5 pt-2 border-t border-[var(--bd)]">
              <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">Favourite pens</h3>
              <div className="flex gap-2">
                {prefs.fav.map((fav, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={fav ? `Favourite pen ${idx + 1}: tap to use` : `Favourite pen ${idx + 1} is empty: tap to save the current pen`}
                    className="ss-focus flex-1 min-h-[44px] rounded-xl border border-[var(--bd)] bg-transparent grid place-items-center cursor-pointer"
                    onClick={() => {
                      if (replacing) {
                        onSaveFavorite(idx);
                        setReplacing(false);
                      } else onUseFavorite(idx);
                    }}
                  >
                    {fav ? (
                      <span className="w-5 h-5 rounded-full block border border-black/15" style={{ background: fav.c === 'ink' ? 'var(--fg)' : fav.c, opacity: fav.t === 'hl' ? 0.55 : 1 }} />
                    ) : (
                      <span className="text-[var(--mu)] text-[18px] leading-none">+</span>
                    )}
                  </button>
                ))}
              </div>
              <span className="text-[11.5px] text-[var(--mu)]">Tap to use a saved pen. An empty slot saves the current pen. To replace a saved pen, tap Replace, then its slot.</span>
              <button
                type="button"
                className="ss-focus self-start min-h-[36px] px-3 rounded-full border border-[var(--bd)] bg-transparent text-[var(--fg)] text-[12px] cursor-pointer"
                onClick={() => setReplacing((r) => !r)}
                aria-pressed={replacing}
              >
                {replacing ? 'Tap a slot to save the current pen…' : 'Replace a saved pen'}
              </button>
            </section>
          )}

          <section aria-label="Handwriting recognition" className="flex flex-col gap-1.5 pt-2 border-t border-[var(--bd)]">
            <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">Handwriting recognition</h3>
            <Dropdown
              label="Recognition language"
              value={prefs.rl === 'ar' || prefs.rl === 'en' ? prefs.rl : 'mix'}
              options={[
                { value: 'mix', label: 'Arabic + English together' },
                { value: 'en', label: 'English only' },
                { value: 'ar', label: 'العربية فقط (Arabic only)' },
              ]}
              onChange={(v) => onUpdatePrefs({ rl: v as string })}
            />
            <Dropdown
              label="Recognition mode"
              value={prefs.rm === 0 ? 0 : 1}
              options={[
                { value: 1, label: 'Online first (sends ink to Google)' },
                { value: 0, label: 'On-device only (nothing leaves this device)' },
              ]}
              onChange={(v) => onUpdatePrefs({ rm: v })}
            />
            <span className="text-[11.5px] text-[var(--mu)]">
              Online mode sends only the strokes being converted, never the whole notebook, to Google Input Tools, and falls back to on-device reading if it fails.
            </span>
            <OfflineStatus />
          </section>

          <section aria-label="Eraser" className="flex flex-col gap-1.5 pt-2 border-t border-[var(--bd)]">
            <h3 className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">Eraser</h3>
            <Dropdown
              label="Eraser mode"
              value={prefs.em ? 1 : 0}
              options={[
                { value: 0, label: 'Delete the whole item' },
                { value: 1, label: 'Erase only the part I touch' },
              ]}
              onChange={(v) => onUpdatePrefs({ em: v })}
            />
            <Dropdown
              label="Eraser target"
              value={prefs.eh ? 1 : 0}
              options={[
                { value: 0, label: 'All strokes' },
                { value: 1, label: 'Highlighter only' },
              ]}
              onChange={(v) => onUpdatePrefs({ eh: v })}
            />
          </section>
        </div>
      </div>
    </div>
  );
};

/** Shows whether handwriting-to-text and PDF import will work without internet, and lets you download them. */
export function OfflineStatus() {
  const [ready, setReady] = useState(offlineReady());
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2 text-[11.5px] text-[var(--mu)]" role="status" aria-live="polite">
      <span className="flex-1">
        {ready ? 'Offline tools ready: handwriting to text and PDF import work without internet.' : msg || 'Offline tools not downloaded yet. The app opens offline, but handwriting to text and PDF import need them.'}
      </span>
      {!ready && (
        <button
          type="button"
          disabled={busy}
          className="min-h-[36px] px-3 rounded-full border border-[var(--bd)] bg-transparent text-[var(--fg)] text-[12px] cursor-pointer"
          onClick={() => {
            setBusy(true);
            void warmOffline(setMsg).then(() => {
              setReady(offlineReady());
              setBusy(false);
            });
          }}
        >
          {busy ? 'Downloading…' : 'Download'}
        </button>
      )}
    </div>
  );
}

/* 3. PopMenu (Export & Backup / Copy Page) */
export interface PopMenuSection {
  title: string;
  items: { label: string; hint?: string; danger?: boolean; onClick: () => void }[];
}

export const PopMenu: React.FC<
  ExitProps & {
    id: string;
    sections: PopMenuSection[];
    anchorSelector: string;
    onClose: () => void;
  }
> = ({ id, sections, anchorSelector, exiting = false, onExited, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  useAnchorRight(menuRef, anchorSelector);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = menuRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: -8, scale: 0.95, origin: 'top right', duration: 0.26 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current?.(), { y: -6, scale: 0.96, duration: 0.16 });
    }
  }, [exiting]);

  useEffect(() => {
    const el = menuRef.current;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (el && !el.contains(t) && !t.closest(anchorSelector)) onClose();
    };
    const timer = window.setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [anchorSelector, onClose]);

  return (
    <div
      id={id}
      ref={menuRef}
      role="menu"
      className={`ss-surface ss-anim absolute z-30 top-[62px] max-md:top-[52px] right-[68px] max-md:right-[60px] w-[248px] max-w-[calc(100%-80px)] max-h-[min(75%,500px)] max-md:max-h-[calc(100%-174px)] overflow-y-auto ss-scroll rounded-[24px] p-2 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div className="flex flex-col">
        {sections.map((sec, si) => (
          <div key={sec.title} className={si > 0 ? 'mt-1.5 pt-1.5 border-t border-[var(--bd)]' : ''}>
            <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--mu)]">{sec.title}</div>
            {sec.items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  onClose();
                  item.onClick();
                }}
                className={`ss-focus w-full px-2.5 py-1.5 rounded-[15px] text-left text-[12.5px] font-medium flex items-center justify-between gap-2 hover:bg-[var(--sel)] transition-colors cursor-pointer ${
                  item.danger ? 'text-[#ff453a]' : 'text-[var(--fg)]'
                }`}
              >
                <span className="truncate">{item.label}</span>
                {item.hint && <span className="text-[11px] ss-mono text-[var(--mu)] shrink-0">{item.hint}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

/* 4. Custom HSV Color Wheel Picker */
function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)].map((z) => Math.round(z * 255)) as [number, number, number];
}

const rgbToHex = (a: [number, number, number]) =>
  '#' + a.map((z) => z.toString(16).padStart(2, '0')).join('');

function hexToHsv(hx: string): [number, number, number] {
  const n = parseInt(hx.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) {
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx];
}

export const ColorWheelModal: React.FC<
  ExitProps & {
    initialHex: string;
    onChangeColor: (hex: string) => void;
    onClose: () => void;
  }
> = ({ initialHex, exiting = false, onExited, onChangeColor, onClose }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const init = /^#[0-9a-f]{6}$/i.test(initialHex) ? initialHex : '#ff9f0a';
  const hsvRef = useRef<[number, number, number]>(hexToHsv(init));
  const dragModeRef = useRef<'h' | 's' | null>(null);
  const [hex, setHex] = useState(init);

  const paintWheel = (emit: boolean) => {
    const cv = cvRef.current;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const W = 200;
    const C = 100;
    const Ro = 96;
    const Ri = 74;
    const Q = 50;
    const [h, s, v] = hsvRef.current;
    const im = g.createImageData(W, W);
    const D = im.data;
    for (let y = 0; y < W; y++) {
      for (let X = 0; X < W; X++) {
        const dx = X - C;
        const dy = y - C;
        const r = Math.hypot(dx, dy);
        let k: [number, number, number] | null = null;
        if (r <= Ro && r >= Ri) {
          k = hsv2rgb(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, 1, 1);
        } else if (Math.abs(dx) <= Q && Math.abs(dy) <= Q) {
          k = hsv2rgb(h, (dx + Q) / (2 * Q), 1 - (dy + Q) / (2 * Q));
        }
        if (!k) continue;
        const i = (y * W + X) * 4;
        D[i] = k[0];
        D[i + 1] = k[1];
        D[i + 2] = k[2];
        D[i + 3] = 255;
      }
    }
    g.clearRect(0, 0, W, W);
    g.putImageData(im, 0, 0);
    const dot = (X: number, Y: number) => {
      g.beginPath();
      g.arc(X, Y, 8, 0, Math.PI * 2);
      g.lineWidth = 3;
      g.strokeStyle = '#fff';
      g.stroke();
      g.beginPath();
      g.arc(X, Y, 9.5, 0, Math.PI * 2);
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.stroke();
    };
    const a = (h * Math.PI) / 180;
    const mr = (Ro + Ri) / 2;
    dot(C + mr * Math.cos(a), C + mr * Math.sin(a));
    dot(C - Q + s * 2 * Q, C - Q + (1 - v) * 2 * Q);
    const cur = rgbToHex(hsv2rgb(h, s, v));
    setHex(cur);
    if (emit) onChangeColor(cur);
  };

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    if (!exiting) {
      paintWheel(false);
      SSMotion.popIn(boxRef.current, { y: 12, scale: 0.94, duration: 0.28 });
    } else {
      SSMotion.popOut(boxRef.current, () => onExitedRef.current?.(), { y: 10, scale: 0.95, duration: 0.18 });
    }
  }, [exiting]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const timer = window.setTimeout(() => {
      window.addEventListener('pointerdown', onDown, true);
      window.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = cvRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const C = 100;
    const Ri = 74;
    const Q = 50;
    const X = ((e.clientX - r.left) * 200) / r.width - C;
    const Y = ((e.clientY - r.top) * 200) / r.height - C;
    if (!dragModeRef.current) {
      dragModeRef.current = Math.hypot(X, Y) >= Ri - 6 ? 'h' : 's';
    }
    if (dragModeRef.current === 'h') {
      hsvRef.current[0] = ((Math.atan2(Y, X) * 180) / Math.PI + 360) % 360;
    } else {
      hsvRef.current[1] = Math.max(0, Math.min(1, (X + Q) / (2 * Q)));
      hsvRef.current[2] = 1 - Math.max(0, Math.min(1, (Y + Q) / (2 * Q)));
    }
    paintWheel(true);
  };

  return (
    <div
      className={`absolute z-40 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        id="cp"
        ref={boxRef}
        role="dialog"
        aria-label="Custom colour picker"
        className="ss-surface ss-anim p-3.5 rounded-[24px] flex flex-col gap-3 items-center"
      >
        <canvas
          ref={cvRef}
          width={200}
          height={200}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragModeRef.current = null;
            handlePointer(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) handlePointer(e);
          }}
          onPointerUp={() => {
            dragModeRef.current = null;
          }}
          className="w-[200px] h-[200px] touch-none cursor-crosshair"
        />
        <div className="flex items-center gap-2 w-full">
          <span
            className="w-7 h-7 rounded-full shrink-0 border border-[var(--bd)]"
            style={{ background: hex }}
          />
          <input
            type="text"
            aria-label="Hex colour"
            maxLength={7}
            spellCheck={false}
            value={hex}
            onChange={(e) => {
              const val = e.target.value;
              setHex(val);
              if (/^#[0-9a-f]{6}$/i.test(val)) {
                hsvRef.current = hexToHsv(val);
                paintWheel(true);
              }
            }}
            className="flex-1 min-w-0 border border-[var(--bd)] rounded-[15px] bg-[var(--cv)] text-[var(--fg)] text-[13px] ss-mono px-2.5 py-1.5 outline-none focus:border-[var(--ac)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-[15px] bg-[var(--ac)] text-white text-[12.5px] font-medium cursor-pointer active:scale-95 transition-transform"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

/* 5. Right-Click Context Menu */
interface ContextMenuProps extends ExitProps {
  x: number;
  y: number;
  item: CanvasItem | null;
  selectedCount: number;
  canGroup: boolean;
  canPaste: boolean;
  onChangeColor: (c: string) => void;
  onOpenCustomColor: () => void;
  onChangeTextFont: (f: FontKey) => void;
  onChangeTextSize: (delta: number) => void;
  onEditText: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onCut: () => void;
  onGroup: () => void;
  onPaste: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  item,
  canGroup,
  canPaste,
  exiting = false,
  onExited,
  onChangeColor,
  onOpenCustomColor,
  onChangeTextFont,
  onChangeTextSize,
  onEditText,
  onDuplicate,
  onCopy,
  onCut,
  onGroup,
  onPaste,
  onDelete,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const parent = el.parentElement?.getBoundingClientRect();
    if (parent) {
      setPos({
        left: Math.max(8, Math.min(x, parent.width - el.offsetWidth - 8)),
        top: Math.max(8, Math.min(y, parent.height - el.offsetHeight - 8)),
      });
    }
  }, [x, y]);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = menuRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: 6, scale: 0.94, origin: 'top left', duration: 0.24 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current?.(), { y: 4, scale: 0.95, duration: 0.16 });
    }
  }, [exiting]);

  useEffect(() => {
    const el = menuRef.current;
    const onDown = (e: PointerEvent) => {
      if (el && !el.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const timer = window.setTimeout(() => {
      window.addEventListener('pointerdown', onDown, true);
      window.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      id="cx"
      ref={menuRef}
      role="menu"
      style={{ left: pos.left, top: pos.top }}
      className={`ss-surface ss-anim absolute z-35 w-[228px] max-h-[min(72%,460px)] overflow-y-auto ss-scroll rounded-[24px] p-2 flex flex-col gap-0.5 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      {item?.t === 't' && (
        <>
          <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--mu)]">Font</div>
          {FDL.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                onChangeTextFont(k);
                onClose();
              }}
              style={{ fontFamily: FD[k] }}
              className="ss-focus w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] flex justify-between items-center cursor-pointer transition-colors"
            >
              <span>{label}</span>
              {(item.f || 'sans') === k && <span className="text-[var(--ac-text)]">✓</span>}
            </button>
          ))}
          <div className="px-2.5 pt-1.5 pb-0.5 text-[11px] font-semibold text-[var(--mu)]">Size</div>
          <div className="flex items-center justify-between px-2 py-1">
            <button
              type="button"
              onClick={() => onChangeTextSize(-4)}
              aria-label="Decrease text size"
              className="px-2.5 py-1 rounded-[15px] bg-[var(--sel)] text-[12px] font-medium cursor-pointer"
            >
              A−
            </button>
            <span className="text-[12px] ss-mono text-[var(--fg)]">{item.z} pt</span>
            <button
              type="button"
              onClick={() => onChangeTextSize(4)}
              aria-label="Increase text size"
              className="px-2.5 py-1 rounded-[15px] bg-[var(--sel)] text-[12px] font-medium cursor-pointer"
            >
              A+
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditText();
            }}
            className="ss-focus w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
          >
            Edit text
          </button>
        </>
      )}

      <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--mu)]">Colour</div>
      <div className="flex items-center justify-between px-2 py-1">
        {COLS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            onClick={() => {
              onChangeColor(c);
              onClose();
            }}
            style={{ background: c === 'ink' ? 'linear-gradient(135deg,#1d1d1f 50%,#f5f5f7 50%)' : c }}
            className="w-[18px] h-[18px] rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.22)] cursor-pointer hover:scale-110 transition-transform"
          />
        ))}
        <button
          type="button"
          aria-label="Custom colour"
          onClick={() => {
            onClose();
            onOpenCustomColor();
          }}
          className="w-[18px] h-[18px] rounded-full p-[2px] cursor-pointer hover:scale-110 transition-transform"
          style={{
            background: 'var(--brand-spectrum)',
          }}
        >
          <span className="w-full h-full rounded-full bg-[var(--cv)] block" />
        </button>
      </div>

      {item && (
        <div className="mt-1 pt-1 border-t border-[var(--bd)] flex flex-col">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDuplicate();
            }}
            className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onCopy();
            }}
            className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
          >
            Copy
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onCut();
            }}
            className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
          >
            Cut
          </button>
          {canGroup && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGroup();
              }}
              className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
            >
              Group
            </button>
          )}
        </div>
      )}

      {canPaste && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onPaste();
          }}
          className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
        >
          Paste
        </button>
      )}

      {item && (
        <button
          type="button"
          onClick={() => {
            onDelete();
            onClose();
          }}
          className="w-full px-2.5 py-1.5 rounded-[15px] text-left text-[13px] text-[#ff453a] hover:bg-[var(--sel)] cursor-pointer transition-colors"
        >
          Delete
        </button>
      )}
    </div>
  );
};

/* 6. Command Palette */
export const CommandPalette: React.FC<
  ExitProps & {
    commands: CommandEntry[];
    onClose: () => void;
  }
> = ({ commands, exiting = false, onExited, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const backdropRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  const safeIdx = Math.min(activeIdx, Math.max(filtered.length - 1, 0));

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    if (!exiting) {
      SSMotion.modalIn(backdropRef.current, boxRef.current);
    } else {
      SSMotion.modalOut(backdropRef.current, boxRef.current, () => onExitedRef.current?.());
    }
  }, [exiting]);

  useEffect(() => {
    if (listRef.current) {
      SSMotion.scroll(listRef.current);
      return () => SSMotion.unscroll(listRef.current);
    }
  }, []);

  useEffect(() => {
    SSMotion.resize(listRef.current);
    const act = listRef.current?.firstElementChild?.children[safeIdx] as HTMLElement | undefined;
    if (act) SSMotion.scrollTo(listRef.current, act, -40);
  }, [query, safeIdx]);

  return (
    <div
      id="pal"
      ref={backdropRef}
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/25 dark:bg-black/50 backdrop-blur-[4px] ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        id="pb"
        ref={boxRef}
        role="dialog"
        aria-label="Command palette"
        className="ss-surface ss-anim w-[min(500px,92vw)] rounded-[24px] overflow-hidden"
      >
        <input
          id="pi"
          type="text"
          autoFocus
          placeholder="Type a command"
          aria-label="Command"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((i) => Math.max(i - 1, 0));
            } else if (e.key === 'Enter' && filtered[safeIdx]) {
              e.preventDefault();
              onClose();
              filtered[safeIdx].run();
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          className="w-full border-0 border-b border-[var(--bd)] bg-transparent text-[var(--fg)] text-[14.5px] px-4 py-3.5 outline-none placeholder:text-[var(--mu)]"
        />
        <div id="pl" ref={listRef} className="max-h-[50vh] overflow-y-auto ss-scroll p-2">
          <div className="flex flex-col gap-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[13px] text-[var(--mu)]">No matching commands</div>
            ) : (
              filtered.map((cmd, idx) => (
                <button
                  key={cmd.label + idx}
                  type="button"
                  onClick={() => {
                    onClose();
                    cmd.run();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-[15px] text-[13px] text-left cursor-pointer transition-colors duration-150 ${
                    idx === safeIdx
                      ? 'bg-[var(--ac)] text-white'
                      : 'text-[var(--fg)] hover:bg-[var(--sel)]'
                  }`}
                >
                  <span>{cmd.label}</span>
                  {cmd.shortcut && (
                    <span className={`text-[11.5px] ss-mono ${idx === safeIdx ? 'text-white/80' : 'text-[var(--mu)]'}`}>
                      {cmd.shortcut}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 7. Keyboard Shortcuts Sheet */
export const ShortcutsModal: React.FC<
  ExitProps & {
    shortcuts: [string, string][];
    onClose: () => void;
  }
> = ({ shortcuts, exiting = false, onExited, onClose }) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    if (!exiting) {
      SSMotion.modalIn(backdropRef.current, boxRef.current);
    } else {
      SSMotion.modalOut(backdropRef.current, boxRef.current, () => onExitedRef.current?.());
    }
  }, [exiting]);

  useEffect(() => {
    if (scrollRef.current) {
      SSMotion.scroll(scrollRef.current);
      return () => SSMotion.unscroll(scrollRef.current);
    }
  }, []);

  return (
    <div
      id="ks"
      ref={backdropRef}
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/25 dark:bg-black/50 backdrop-blur-[4px] ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
        className="ss-surface ss-anim w-[min(420px,92vw)] rounded-[24px] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[var(--bd)]">
          <h3 className="m-0 text-[15px] font-semibold text-[var(--fg)]">Shortcuts</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="px-2.5 py-0.5 rounded-full text-[12px] text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer transition-colors"
          >
            Esc
          </button>
        </div>
        <div ref={scrollRef} className="max-h-[70vh] overflow-y-auto ss-scroll px-4 py-2.5">
          <div className="flex flex-col">
            {shortcuts.map(([keys, desc]) => (
              <div key={keys} className="flex items-center justify-between gap-4 py-1.5 text-[12.5px]">
                <span className="ss-mono text-[11.5px] px-2 py-0.5 rounded-[11px] bg-[var(--sel)] text-[var(--fg)] shrink-0">
                  {keys}
                </span>
                <span className="text-[var(--mu)] text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
