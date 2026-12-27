/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import React, { useEffect, useRef } from 'react';
import { FavoritePen, Prefs } from '../types/solarscribe';
import { SSMotion } from '../utils/motion';
import { COLS, FD, FDL, HANDWRITING_FONTS, SIZES } from '../utils/theme';
import { Dropdown, Switch } from './Dropdown';
import { OfflineStatus } from './Popovers';

export const LASER_COLORS = ['#ff3b30', '#34c759', '#2f7bff', '#ffcc00', '#d93a9e'];

const PEN_TYPES: [string, string, string][] = [
  ['fn', 'Smooth ink', 'M3 14C11 1 20 19 28 8S41 7 45 5'],
  ['ink', 'Classic', 'M3 14C11 1 20 19 28 8S41 7 45 5'],
  ['pc', 'Pencil', 'M3 14C11 1 20 19 28 8S41 7 45 5'],
  ['mk', 'Marker', 'M3 14C11 1 20 19 28 8S41 7 45 5'],
];
const typeLook = (k: string) =>
  k === 'fn' ? { w: 3.4, o: 1, dash: undefined, cap: 'round' as const } : k === 'ink' ? { w: 2.4, o: 1, dash: undefined, cap: 'round' as const } : k === 'pc' ? { w: 2.6, o: 0.75, dash: '1.2 1.6', cap: 'round' as const } : { w: 6.5, o: 0.55, dash: undefined, cap: 'butt' as const };

const Heading: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="flex items-center justify-between">
    <h3 className="m-0 text-[12px] font-semibold text-[var(--fg)]">{children}</h3>
    {right}
  </div>
);

export interface ToolMenuProps {
  kind: string;
  color: string;
  size: number;
  brush: string;
  laserColor: string;
  prefs: Prefs;
  favorites: (FavoritePen | null)[];
  exiting: boolean;
  onExited: () => void;
  onPickColor: (c: string) => void;
  onPickSize: (s: number) => void;
  onPickBrush: (b: string) => void;
  onLaserColor: (c: string) => void;
  onCustomColor?: () => void;
  onUpdatePrefs: (patch: Partial<Prefs>, msg?: string) => void;
  onUseFavorite: (i: number) => void;
  onSaveFavorite: (i: number) => void;
}

/** Settings of one tool (or of Change style), opening above the toolbar. Everything a tool needs is in here. */
export const ToolOptionsPopup: React.FC<ToolMenuProps> = (p) => {
  const { kind, color, size, brush, laserColor, prefs, favorites, exiting, onExited } = p;
  const ref = useRef<HTMLDivElement>(null);
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;
  useEffect(() => {
    const el = ref.current;
    if (!exiting) SSMotion.popIn(el, { y: 10, scale: 0.94, origin: 'bottom center', duration: 0.26 });
    else SSMotion.popOut(el, () => onExitedRef.current(), { y: 8, scale: 0.95, duration: 0.16 });
  }, [exiting]);

  const titles: Record<string, string> = { pen: 'Pen', hl: 'Highlighter', tx: 'Text', laser: 'Laser pointer', style: 'Change style' };
  const isCustom = !(COLS as readonly string[]).includes(color);
  const ink = color === 'ink' ? 'var(--fg)' : color;
  const hasBrush = kind === 'pen' || kind === 'style';
  const hasSize = kind === 'pen' || kind === 'hl' || kind === 'style';
  const tog = (label: string, hint: string, key: 'as' | 'pm' | 'tg' | 'sc' | 'ac') => (
    <div key={key} className="flex items-center justify-between gap-3">
      <span className="flex flex-col leading-tight">
        <span className="text-[13px] font-medium text-[var(--fg)]">{label}</span>
        <span className="text-[11.5px] text-[var(--mu)]">{hint}</span>
      </span>
      <Switch label={label} checked={!!prefs[key]} onChange={(v) => p.onUpdatePrefs({ [key]: v ? 1 : 0 } as Partial<Prefs>)} />
    </div>
  );
  const empty = favorites.findIndex((f) => !f);

  return (
    <div className={`absolute z-20 bottom-[72px] max-md:bottom-[calc(max(8px,var(--sb))+72px)] left-1/2 -translate-x-1/2 w-[min(380px,calc(100%-16px))] ${exiting ? 'pointer-events-none' : ''}`}>
      <div id="topt" ref={ref} role="group" aria-label={`${titles[kind] || 'Tool'} settings`} className="ss-surface ss-anim flex flex-col gap-3.5 p-3.5 rounded-[26px] max-h-[min(64vh,540px)] overflow-y-auto ss-scroll">
        {kind === 'pen' && (
          <section className="flex flex-col gap-2" aria-label="Favourite pens">
            <Heading>Favourite pens</Heading>
            <div className="flex items-center gap-2">
              {favorites.map((f, i) =>
                f ? (
                  <span key={i} className="relative">
                    <button type="button" aria-label={`Favourite pen ${i + 1}`} onClick={() => p.onUseFavorite(i)}
                      className="ss-focus w-11 h-11 rounded-full grid place-items-center cursor-pointer border border-[var(--bd)] bg-transparent">
                      <span className="rounded-full block" style={{ width: 8 + Math.min(f.s, 16), height: 8 + Math.min(f.s, 16), background: f.c === 'ink' ? 'var(--fg)' : f.c, opacity: f.t === 'hl' ? 0.55 : 1 }} />
                    </button>
                    <button type="button" aria-label={`Remove favourite pen ${i + 1}`} onClick={() => p.onUpdatePrefs({ fav: favorites.map((x, j) => (j === i ? null : x)) })}
                      className="ss-focus absolute -top-1 -right-1 w-5 h-5 rounded-full grid place-items-center bg-[var(--sel)] text-[var(--fg)] text-[12px] leading-none cursor-pointer">×</button>
                  </span>
                ) : null
              )}
              <button type="button" aria-label="Add the current pen to favourites" onClick={() => p.onSaveFavorite(empty >= 0 ? empty : favorites.length - 1)}
                className="ss-focus w-11 h-11 rounded-full grid place-items-center cursor-pointer border border-dashed border-[var(--mu)] bg-transparent text-[var(--mu)] text-[20px] leading-none">+</button>
            </div>
          </section>
        )}

        {hasBrush && (
          <section className="flex flex-col gap-2" aria-label="Pen type">
            <Heading>Pen type</Heading>
            <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Pen type">
              {PEN_TYPES.map(([k, label, d]) => {
                const l = typeLook(k);
                return (
                  <button key={k} type="button" role="radio" aria-checked={brush === k} aria-label={label} onClick={() => p.onPickBrush(k)}
                    className={`ss-focus rounded-2xl py-1.5 flex flex-col items-center gap-0.5 cursor-pointer border ${brush === k ? 'border-[var(--ac)] bg-[var(--sel)]' : 'border-transparent bg-transparent'}`}>
                    <svg viewBox="0 0 48 20" className="w-full h-5" aria-hidden="true">
                      <path d={d} fill="none" stroke="var(--fg)" strokeWidth={l.w} strokeOpacity={l.o} strokeDasharray={l.dash} strokeLinecap={l.cap} />
                    </svg>
                    <span className="text-[10.5px] text-[var(--mu)] leading-none">{label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {hasSize && (
          <section className="flex flex-col gap-1.5" aria-label="Thickness">
            <Heading right={<span className="ss-mono text-[12px] text-[var(--mu)]">{size}</span>}>Thickness</Heading>
            <input type="range" min={1} max={24} value={size} onChange={(e) => p.onPickSize(Number(e.target.value))} aria-label="Thickness" className="w-full accent-[var(--ac)] cursor-pointer" />
            <div className="h-8 rounded-xl bg-[var(--sel)] grid place-items-center overflow-hidden" aria-hidden="true">
              <svg viewBox="0 0 300 32" className="w-full h-8">
                <path d="M14 18C60 4 100 30 150 16S240 6 286 16" fill="none" stroke={ink} strokeWidth={size} strokeLinecap="round" strokeOpacity={kind === 'hl' ? 0.5 : 1} />
              </svg>
            </div>
            <div className="flex gap-2" role="group" aria-label="Quick sizes">
              {SIZES.map((s) => (
                <button key={s} type="button" aria-label={`Size ${s}`} aria-pressed={size === s} onClick={() => p.onPickSize(s)}
                  className={`ss-focus flex-1 h-9 rounded-full grid place-items-center cursor-pointer ${size === s ? 'bg-[var(--sel)]' : ''}`}>
                  <span className="rounded-full block bg-[var(--fg)]" style={{ width: 4 + s * 1.6, height: 4 + s * 1.6 }} />
                </button>
              ))}
            </div>
          </section>
        )}

        {kind !== 'laser' && (
          <section className="flex flex-col gap-2" aria-label="Colour">
            <Heading>Colour</Heading>
            <div className="flex items-center justify-between gap-1" role="group" aria-label="Colour">
              {COLS.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={c === color} onClick={() => p.onPickColor(c)}
                  className={`ss-focus w-8 h-8 rounded-full cursor-pointer border border-black/15 ${c === color ? 'ring-2 ring-offset-2 ring-[var(--ac)]' : ''}`}
                  style={{ background: c === 'ink' ? 'linear-gradient(135deg,#1d1d1f 50%,#f5f5f7 50%)' : c }} />
              ))}
              {p.onCustomColor && (
                <button type="button" aria-label="Colour wheel" aria-pressed={isCustom} onClick={p.onCustomColor}
                  className={`ss-focus w-8 h-8 rounded-full cursor-pointer border border-black/15 ${isCustom ? 'ring-2 ring-offset-2 ring-[var(--ac)]' : ''}`}
                  style={{ background: isCustom ? color : 'conic-gradient(#f43,#fa3,#fe5,#4d6,#3cf,#35f,#a3f,#f4a,#f43)' }} />
              )}
            </div>
          </section>
        )}

        {kind === 'pen' && (
          <section className="flex flex-col gap-3" aria-label="While drawing">
            <label className="flex flex-col gap-1">
              <Heading right={<span className="ss-mono text-[12px] text-[var(--mu)]">{Math.round(prefs.sm * 100)}%</span>}>Ink smoothing</Heading>
              <input type="range" min={0} max={100} value={Math.round(prefs.sm * 100)} onChange={(e) => p.onUpdatePrefs({ sm: Number(e.target.value) / 100 })} aria-label="Ink smoothing" className="w-full accent-[var(--ac)] cursor-pointer" />
            </label>
            {tog('Auto-shape', 'Hold still to snap lines and circles', 'as')}
            {tog('Palm rejection', 'Ignore touches while the pen is near', 'pm')}
            {tog('Two-finger tap to undo', 'Three fingers to redo', 'tg')}
            {tog('Scribble to erase', 'Scratch over ink to remove it', 'sc')}
            <Dropdown
              label="Ink speed"
              value={(prefs.ll || 'auto') as string}
              options={[
                { value: 'auto', label: 'Automatic (recommended)' },
                { value: 'on', label: 'Fastest (can darken big windows on some PCs)' },
                { value: 'off', label: 'Compatible (slightly slower)' },
              ]}
              onChange={(v) => p.onUpdatePrefs({ ll: v as string })}
            />
          </section>
        )}

        {kind === 'tx' && (
          <section className="flex flex-col gap-3" aria-label="Handwriting to text">
            <Heading>Handwriting to text</Heading>
            {tog('Auto-convert to text', 'Pause after writing', 'ac')}
            <Dropdown
              label="Converted-text font"
              value={(prefs.af || 'indie') as string}
              options={HANDWRITING_FONTS.map((k) => ({ value: k as string, label: FDL.find((f) => f[0] === k)?.[1] || k, fontFamily: FD[k] }))}
              onChange={(v) => p.onUpdatePrefs({ af: v as Prefs['af'] })}
            />
            <Dropdown
              label="Recognition language"
              value={prefs.rl === 'ar' || prefs.rl === 'en' ? prefs.rl : 'mix'}
              options={[
                { value: 'mix', label: 'Arabic + English together' },
                { value: 'en', label: 'English only' },
                { value: 'ar', label: 'العربية فقط (Arabic only)' },
              ]}
              onChange={(v) => p.onUpdatePrefs({ rl: v as string })}
            />
            <Dropdown
              label="Recognition mode"
              value={prefs.rm === 0 ? 0 : 1}
              options={[
                { value: 1, label: 'Online first (sends ink to Google)' },
                { value: 0, label: 'On-device only (nothing leaves this device)' },
              ]}
              onChange={(v) => p.onUpdatePrefs({ rm: v })}
            />
            <span className="text-[11.5px] text-[var(--mu)]">Online mode sends only the strokes being converted, never the whole notebook, to Google Input Tools, and falls back to on-device reading if it fails.</span>
            <OfflineStatus />
          </section>
        )}

        {kind === 'laser' && (
          <section className="flex flex-col gap-3" aria-label="Laser pointer">
            <Heading>Colour</Heading>
            <div className="flex items-center gap-3" role="group" aria-label="Laser colour">
              {LASER_COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Laser colour ${c}`} aria-pressed={c === laserColor} onClick={() => p.onLaserColor(c)}
                  className={`ss-focus w-9 h-9 rounded-full cursor-pointer border border-black/15 ${c === laserColor ? 'ring-2 ring-offset-2 ring-[var(--ac)]' : ''}`} style={{ background: c }} />
              ))}
            </div>
            <label className="flex flex-col gap-1">
              <Heading right={<span className="ss-mono text-[12px] text-[var(--mu)]">{prefs.lt || 4} s</span>}>Fade time</Heading>
              <input type="range" min={2} max={8} step={0.5} value={prefs.lt || 4} onChange={(e) => p.onUpdatePrefs({ lt: Number(e.target.value) })} aria-label="Fade time in seconds" className="w-full accent-[var(--ac)] cursor-pointer" />
            </label>
            <span className="text-[11.5px] text-[var(--mu)]">Draw to point at something. The line fades away and is never saved.</span>
          </section>
        )}
      </div>
    </div>
  );
};
