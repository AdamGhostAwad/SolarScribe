/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActiveTool, FavoritePen, ShapeKind, ToolId } from '../types/solarscribe';
import { SSMotion } from '../utils/motion';
import { COLS, isShapeTool, SHAPES, SIZES, TOOLS } from '../utils/theme';
import { AnimatedPresence } from './AnimatedPresence';
import { ToolIcon } from './Icons';

interface ToolbarProps {
  activeTool: ActiveTool;
  lastShape: ShapeKind;
  color: string;
  size: number;
  shapeMenuOpen: boolean;
  eraserModePart: boolean;
  eraserSize: number;
  favorites: (FavoritePen | null)[];
  onSelectTool: (tool: ToolId) => void;
  onSelectShape: (shape: ShapeKind) => void;
  onSelectColor: (color: string) => void;
  onOpenCustomColor: () => void;
  onInsertImage: (file: File) => void;
  onGroupSelected: () => void;
  onSelectSize: (size: number) => void;
  onUseFavorite: (index: number, shiftKey: boolean) => void;
  onSaveFavorite: (index: number) => void;
  onOpenPenSettings: () => void;
  onSetEraserPart: (part: boolean) => void;
  onSetEraserSize: (size: number) => void;
  /** Which tool's settings are open (phones open them by tapping the tool that is already selected). */
  toolMenu: string | null;
  brush: string;
  laserColor: string;
  /** Look of the first selected item, shown in the Change style panel. */
  styleBase: { c: string; w: number; b: string } | null;
  onBrush: (b: string) => void;
  onLaserColor: (c: string) => void;
  onCloseMenu: () => void;
  onChangeStyle: () => void;
  onRestyle: (patch: { c?: string; w?: number; b?: string }) => void;
}

const ShapePickerPopup: React.FC<{
  activeTool: ActiveTool;
  exiting: boolean;
  onExited: () => void;
  onSelectShape: (k: ShapeKind) => void;
}> = ({ activeTool, exiting, onExited, onSelectShape }) => {
  const shapePopRef = useRef<HTMLDivElement>(null);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = shapePopRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: 12, scale: 0.94, origin: 'bottom center', duration: 0.28 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current(), { y: 10, scale: 0.95, duration: 0.17 });
    }
  }, [exiting]);

  return (
    <div
      className={`absolute z-20 bottom-[72px] max-md:bottom-[114px] left-1/2 -translate-x-1/2 max-w-[calc(100%-24px)] ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        id="sp"
        ref={shapePopRef}
        role="dialog"
        aria-label="Shapes"
        className="ss-surface ss-anim grid grid-cols-5 gap-1 p-2 rounded-[24px]"
      >
        {SHAPES.map(([k, label], j) => {
          const active = activeTool === k;
          const shortcut = j < 10 ? String((j + 1) % 10) : '';
          return (
            <button
              key={k}
              type="button"
              onClick={(e) => {
                SSMotion.springTap(e.currentTarget);
                onSelectShape(k);
              }}
              title={shortcut ? `${label} (${shortcut})` : label}
              aria-label={label}
              className={`ss-focus relative w-10 h-10 rounded-[15px] grid place-items-center transition-colors duration-150 cursor-pointer ${
                active ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
              }`}
            >
              <ToolIcon name={k} className="w-[18px] h-[18px]" />
              {shortcut && (
                <span
                  className={`absolute right-1 bottom-0.5 text-[9px] ss-mono leading-none ${
                    active ? 'text-white/85' : 'text-[var(--mu)]'
                  }`}
                >
                  {shortcut}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const LASER_COLORS = ['#ff3b30', '#34c759', '#2f7bff', '#ffcc00', '#d93a9e'];
const BRUSHES: [string, string][] = [
  ['fn', 'Fountain'],
  ['pc', 'Pencil'],
  ['mk', 'Marker'],
];

/** Settings of one tool (or of the Change style action). Opens above the toolbar. */
const ToolOptionsPopup: React.FC<{
  kind: string;
  color: string;
  size: number;
  brush: string;
  laserColor: string;
  exiting: boolean;
  onExited: () => void;
  onPickColor: (c: string) => void;
  onPickSize: (s: number) => void;
  onPickBrush: (b: string) => void;
  onLaserColor: (c: string) => void;
  onCustomColor?: () => void;
  onMore: () => void;
}> = ({ kind, color, size, brush, laserColor, exiting, onExited, onPickColor, onPickSize, onPickBrush, onLaserColor, onCustomColor, onMore }) => {
  const ref = useRef<HTMLDivElement>(null);
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;
  useEffect(() => {
    const el = ref.current;
    if (!exiting) SSMotion.popIn(el, { y: 10, scale: 0.94, origin: 'bottom center', duration: 0.26 });
    else SSMotion.popOut(el, () => onExitedRef.current(), { y: 8, scale: 0.95, duration: 0.16 });
  }, [exiting]);

  const titles: Record<string, string> = { pen: 'Pen', hl: 'Highlighter', tx: 'Text colour', laser: 'Laser pointer', style: 'Change style of the selection' };
  const showBrush = kind === 'pen' || kind === 'style';
  const showColors = kind !== 'laser';
  const showSize = kind === 'pen' || kind === 'hl' || kind === 'style';
  const isCustom = !(COLS as readonly string[]).includes(color);
  return (
    <div className={`absolute z-20 bottom-[72px] max-md:bottom-[64px] left-1/2 -translate-x-1/2 w-[min(360px,calc(100%-16px))] ${exiting ? 'pointer-events-none' : ''}`}>
      <div id="topt" ref={ref} role="group" aria-label={`${titles[kind] || 'Tool'} settings`} className="ss-surface ss-anim flex flex-col gap-2.5 p-3 rounded-[24px]">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mu)]">{titles[kind]}</div>
        {showBrush && (
          <div className="flex gap-1.5" role="group" aria-label="Pen type">
            {BRUSHES.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={brush === k} onClick={() => onPickBrush(k)}
                className={`ss-focus flex-1 min-h-[36px] rounded-full text-[12px] font-medium cursor-pointer transition-colors ${brush === k ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] border border-[var(--bd)] bg-transparent'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        {showColors && (
          <div className="flex items-center justify-between gap-1" role="group" aria-label="Colour">
            {COLS.map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={c === color} onClick={() => onPickColor(c)}
                className={`ss-focus w-8 h-8 rounded-full cursor-pointer border border-black/15 ${c === color ? 'ring-2 ring-offset-2 ring-[var(--ac)] ring-offset-[var(--card,transparent)]' : ''}`}
                style={{ background: c === 'ink' ? 'linear-gradient(135deg,#1d1d1f 50%,#f5f5f7 50%)' : c }} />
            ))}
            {onCustomColor && (
              <button type="button" aria-label="Custom colour" aria-pressed={isCustom} onClick={onCustomColor}
                className={`ss-focus w-8 h-8 rounded-full cursor-pointer border border-black/15 ${isCustom ? 'ring-2 ring-offset-2 ring-[var(--ac)]' : ''}`}
                style={{ background: isCustom ? color : 'conic-gradient(#f43,#fa3,#fe5,#4d6,#3cf,#35f,#a3f,#f4a,#f43)' }} />
            )}
          </div>
        )}
        {kind === 'laser' && (
          <>
            <div className="flex items-center gap-3" role="group" aria-label="Laser colour">
              {LASER_COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Laser colour ${c}`} aria-pressed={c === laserColor} onClick={() => onLaserColor(c)}
                  className={`ss-focus w-9 h-9 rounded-full cursor-pointer border border-black/15 ${c === laserColor ? 'ring-2 ring-offset-2 ring-[var(--ac)]' : ''}`}
                  style={{ background: c }} />
              ))}
            </div>
            <p className="m-0 text-[12px] text-[var(--mu)]">Draw to point at something. The line fades after about two seconds and is never saved.</p>
          </>
        )}
        {showSize && (
          <div className="flex items-center gap-2" role="group" aria-label="Thickness">
            {SIZES.map((s) => (
              <button key={s} type="button" aria-label={`Size ${s}`} aria-pressed={size === s} onClick={() => onPickSize(s)}
                className={`ss-focus w-10 h-10 rounded-full grid place-items-center cursor-pointer ${size === s ? 'bg-[var(--sel)]' : ''}`}>
                <span className="rounded-full block bg-[var(--fg)]" style={{ width: 4 + s * 1.6, height: 4 + s * 1.6 }} />
              </button>
            ))}
            <input type="range" min={1} max={24} value={size} onChange={(e) => onPickSize(Number(e.target.value))} aria-label="Thickness" className="flex-1 accent-[var(--ac)] cursor-pointer" />
          </div>
        )}
        {(kind === 'pen' || kind === 'hl') && (
          <button type="button" onClick={onMore} className="ss-focus self-start min-h-[36px] px-3 rounded-full border border-[var(--bd)] bg-transparent text-[var(--fg)] text-[12px] cursor-pointer">
            More settings, favourites and handwriting
          </button>
        )}
      </div>
    </div>
  );
};

const EraserOptionsPopup: React.FC<{
  eraserModePart: boolean;
  eraserSize: number;
  exiting: boolean;
  onExited: () => void;
  onSetEraserPart: (part: boolean) => void;
  onSetEraserSize: (size: number) => void;
}> = ({ eraserModePart, eraserSize, exiting, onExited, onSetEraserPart, onSetEraserSize }) => {
  const eraserPopRef = useRef<HTMLDivElement>(null);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = eraserPopRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { y: 10, scale: 0.94, origin: 'bottom center', duration: 0.26 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current(), { y: 8, scale: 0.95, duration: 0.16 });
    }
  }, [exiting]);

  return (
    <div
      className={`absolute z-20 bottom-[72px] max-md:bottom-[114px] left-1/2 -translate-x-1/2 max-w-[calc(100%-24px)] ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div
        id="erp"
        ref={eraserPopRef}
        role="group"
        aria-label="Eraser options"
        className="ss-surface ss-anim flex items-center gap-1 p-1.5 rounded-full"
      >
        <button
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onSetEraserPart(true);
          }}
          title="Erase only what the eraser touches (Shift+E)"
          className={`ss-focus px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
            eraserModePart ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          Touched part
        </button>
        <button
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onSetEraserPart(false);
          }}
          title="Delete the whole item you touch (Shift+E)"
          className={`ss-focus px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
            !eraserModePart ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          Whole item
        </button>
        <div className="w-[1px] h-4 bg-[var(--bd)] mx-1 shrink-0" aria-hidden="true" />
        <input
          id="erz"
          type="range"
          min={4}
          max={50}
          value={eraserSize}
          onChange={(e) => onSetEraserSize(Number(e.target.value))}
          aria-label="Eraser size"
          title="Eraser size ([ and ])"
          className="w-[82px] mx-2 accent-[var(--ac)] cursor-pointer"
        />
      </div>
    </div>
  );
};

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  lastShape,
  color,
  size,
  shapeMenuOpen,
  eraserModePart,
  eraserSize,
  favorites,
  onSelectTool,
  onSelectShape,
  onSelectColor,
  onOpenCustomColor,
  onInsertImage,
  onGroupSelected,
  onSelectSize,
  onUseFavorite,
  onSaveFavorite,
  onOpenPenSettings,
  onSetEraserPart,
  onSetEraserSize,
  toolMenu,
  brush,
  laserColor,
  styleBase,
  onBrush,
  onLaserColor,
  onCloseMenu,
  onChangeStyle,
  onRestyle,
}) => {
  const imgInputRef = useRef<HTMLInputElement>(null);
  const tb1Ref = useRef<HTMLDivElement>(null);
  const toolPillRef = useRef<HTMLSpanElement>(null);
  const toolMountedRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const heldRef = useRef(false);

  const isCustomColor = !(COLS as readonly string[]).includes(color);
  const activeToolId: ToolId = isShapeTool(activeTool) ? 'shape' : activeTool;

  useLayoutEffect(() => {
    let raf = 0;
    const syncPill = (immediate: boolean) => {
      const container = tb1Ref.current;
      const pill = toolPillRef.current;
      if (!container || !pill) return;
      const btn = container.querySelector(`[data-t="${activeToolId}"]`) as HTMLElement | null;
      if (btn) SSMotion.slideIndicator(pill, btn, immediate);
    };
    syncPill(!toolMountedRef.current);
    toolMountedRef.current = true;
    const syncImmediateAfterLayout = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => syncPill(true));
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncImmediateAfterLayout) : null;
    if (ro && tb1Ref.current) ro.observe(tb1Ref.current);
    window.addEventListener('resize', syncImmediateAfterLayout);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', syncImmediateAfterLayout);
    };
  }, [activeToolId]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  // On phones the image, group and settings buttons sit in the top row so nothing needs a sideways scroll.
  const [phone, setPhone] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const m = matchMedia('(max-width: 767px)');
    const f = () => setPhone(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  // Row 1 scrolls sideways on phones; the edges fade so it is obvious there is more.
  const [edge, setEdge] = useState({ l: false, r: true });
  useEffect(() => {
    const el = tb1Ref.current;
    if (!el) return;
    const upd = () => setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    upd();
    el.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    return () => {
      el.removeEventListener('scroll', upd);
      window.removeEventListener('resize', upd);
    };
  }, [phone]);
  useEffect(() => {
    if (phone) (tb1Ref.current?.querySelector(`[data-t="${activeToolId}"]`) as HTMLElement | null)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeToolId, phone]);
  const menuKind = toolMenu && (toolMenu === 'style' || (phone && ['pen', 'hl', 'tx', 'laser'].includes(toolMenu))) ? toolMenu : null;
  const lastKind = useRef('pen');
  if (menuKind) lastKind.current = menuKind;
  const menuOpen = !!toolMenu && (menuKind !== null || (phone && toolMenu === 'er'));
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: Event) => {
      const t = e.target as Element | null;
      if (t && (t.closest('#topt') || t.closest('#tb') || t.closest('#erp'))) return;
      onCloseMenu();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMenu();
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [menuOpen, onCloseMenu]);

  const styleBtn = (
    <button
      type="button"
      onClick={(e) => {
        SSMotion.springTap(e.currentTarget);
        onChangeStyle();
      }}
      title="Change style of the selected items"
      aria-label="Change style of the selected items"
      aria-pressed={toolMenu === 'style'}
      className={`ss-focus ${phone ? 'w-[42px] h-9 px-0 grid place-items-center shrink-0' : 'h-8 px-2.5 text-[12px] font-medium'} rounded-full text-[var(--fg)] hover:bg-[var(--sel)] whitespace-nowrap transition-colors cursor-pointer ${toolMenu === 'style' ? 'bg-[var(--sel)]' : ''}`}
    >
      {phone ? <ToolIcon name="style" /> : 'Style'}
    </button>
  );

  const imageBtn = (
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            title="Insert image · upload and resize"
            aria-label="Insert image"
            className={`ss-focus ${phone ? 'w-[44px] h-9 shrink-0' : 'w-8 h-8'} rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] shrink-0 transition-colors cursor-pointer active:scale-95`}
          >
            <ToolIcon name="image" />
          </button>
  );
  const groupBtn = (
          <button
            type="button"
            onClick={(e) => {
              SSMotion.springTap(e.currentTarget);
              onGroupSelected();
            }}
            title="Group selected items"
            aria-label="Group selected items"
            className={`ss-focus ${phone ? 'w-[44px] h-9 shrink-0 px-0 grid place-items-center' : 'h-8 px-2.5 text-[12px] font-medium'} rounded-full text-[var(--fg)] hover:bg-[var(--sel)] whitespace-nowrap shrink-0 transition-colors cursor-pointer`}
          >
            {phone ? <ToolIcon name="group" /> : 'Group'}
          </button>
  );
  const settingsBtn = (
            <button
              id="pst"
              type="button"
              onClick={(e) => {
                SSMotion.springTap(e.currentTarget);
                onOpenPenSettings();
              }}
              title="Pen settings"
              aria-label="Pen settings"
              className={`ss-focus ${phone ? 'w-[44px] h-9 shrink-0' : 'w-8 h-8'} rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] shrink-0 transition-colors cursor-pointer`}
            >
              <ToolIcon name="sliders" />
            </button>
  );

  return (
    <>
      <AnimatedPresence show={shapeMenuOpen}>
        {({ exiting, finishExit }) => (
          <ShapePickerPopup
            activeTool={activeTool}
            exiting={exiting}
            onExited={finishExit}
            onSelectShape={onSelectShape}
          />
        )}
      </AnimatedPresence>

      <AnimatedPresence show={activeTool === 'er' && (!phone || toolMenu === 'er')}>
        {({ exiting, finishExit }) => (
          <EraserOptionsPopup
            eraserModePart={eraserModePart}
            eraserSize={eraserSize}
            exiting={exiting}
            onExited={finishExit}
            onSetEraserPart={onSetEraserPart}
            onSetEraserSize={onSetEraserSize}
          />
        )}
      </AnimatedPresence>

      <AnimatedPresence show={menuKind !== null}>
        {({ exiting, finishExit }) => {
          const k = lastKind.current;
          const st = k === 'style';
          return (
            <ToolOptionsPopup
              kind={k}
              color={st ? styleBase?.c ?? color : color}
              size={st ? styleBase?.w ?? size : size}
              brush={st ? styleBase?.b ?? brush : brush}
              laserColor={laserColor}
              exiting={exiting}
              onExited={finishExit}
              onPickColor={st ? (c) => onRestyle({ c }) : onSelectColor}
              onPickSize={st ? (w) => onRestyle({ w }) : onSelectSize}
              onPickBrush={st ? (b) => onRestyle({ b }) : onBrush}
              onLaserColor={onLaserColor}
              onCustomColor={st ? undefined : onOpenCustomColor}
              onMore={() => {
                onCloseMenu();
                onOpenPenSettings();
              }}
            />
          );
        }}
      </AnimatedPresence>

      {/* Bottom Drafting Dock */}
      <div
        id="tb"
        role="toolbar"
        aria-label="Drawing tools"
        className="ss-surface absolute z-20 bottom-3.5 left-1/2 -translate-x-1/2 md:rounded-full max-md:rounded-[28px] md:w-max md:max-w-[calc(100%-136px)] min-w-0 max-md:w-[calc(100%-16px)] max-md:max-w-none px-2.5 py-1.5 flex items-center max-md:flex-col max-md:items-stretch max-md:gap-0.5 max-md:px-2 max-md:py-[3px] max-md:bottom-[max(8px,var(--sb))]"
      >
        {/* Group 1: Tools with GSAP sliding active indicator */}
        <div
          id="tb1"
          ref={tb1Ref}
          className="relative flex shrink-0 items-center gap-0.5 max-md:justify-start max-md:gap-1 max-md:w-full max-md:overflow-x-auto max-md:ss-no-scrollbar"
          style={phone ? { maskImage: `linear-gradient(to right, ${edge.l ? 'transparent 0, #000 28px' : '#000 0'}, ${edge.r ? '#000 calc(100% - 34px), transparent' : '#000 100%'})`, WebkitMaskImage: `linear-gradient(to right, ${edge.l ? 'transparent 0, #000 28px' : '#000 0'}, ${edge.r ? '#000 calc(100% - 34px), transparent' : '#000 100%'})` } : undefined}
        >
          <span
            ref={toolPillRef}
            aria-hidden="true"
            className="absolute top-0 left-0 rounded-full bg-[var(--ac)] pointer-events-none opacity-0"
          />
          {TOOLS.map(([k, label]) => {
            const active = activeToolId === k;
            return (
              <button
                key={k}
                type="button"
                data-t={k}
                onClick={(e) => {
                  SSMotion.springTap(e.currentTarget);
                  onSelectTool(k);
                }}
                title={label}
                aria-label={label}
                aria-pressed={active}
                className={`ss-focus relative z-10 w-8 h-8 max-md:w-[44px] max-md:h-9 max-md:shrink-0 rounded-full grid place-items-center md:shrink-0 transition-colors duration-200 cursor-pointer ${
                  active ? 'text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
                }`}
              >
                <ToolIcon name={k === 'shape' ? lastShape : k} />
              </button>
            );
          })}
          {phone && (
            <>
              {imageBtn}
              {groupBtn}
              {styleBtn}
              {settingsBtn}
            </>
          )}
        </div>

        {phone && (edge.r || edge.l) && (
          <>
            {edge.l && (
              <button type="button" aria-label="Show earlier tools" onClick={() => tb1Ref.current?.scrollBy({ left: -200, behavior: 'smooth' })}
                className="ss-focus absolute left-1.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full grid place-items-center bg-[var(--sel)] text-[var(--fg)] cursor-pointer">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
            )}
            {edge.r && (
              <button type="button" aria-label="Show more tools" onClick={() => tb1Ref.current?.scrollBy({ left: 200, behavior: 'smooth' })}
                className="ss-focus absolute right-1.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full grid place-items-center bg-[var(--sel)] text-[var(--fg)] cursor-pointer">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
              </button>
            )}
          </>
        )}

        <div className="w-[1px] h-[18px] bg-[var(--bd)] mx-2 shrink-0 max-md:hidden" aria-hidden="true" />

        {/* Group 2: Colors, Objects, Sizes, Favorites & Pen Settings */}
        <div
          id="tb2"
          className="flex min-w-0 flex-1 items-center max-md:hidden"
        >
          <div
            id="tb2scroll"
            className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto ss-no-scrollbar py-0.5 max-md:py-0 max-md:overflow-visible max-md:justify-between"
          >
          {/* Ink swatches */}
          <div className="flex items-center gap-1.5 pl-1.5 pr-1 py-0.5 max-md:py-0 shrink-0 max-md:shrink max-md:min-w-0 max-md:flex-1 max-md:justify-between max-md:gap-0 max-md:px-1">
            {COLS.map((c) => {
              const active = color === c;
              const bg = c === 'ink' ? 'linear-gradient(135deg,#1d1d1f 50%,#f5f5f7 50%)' : c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={(e) => {
                    SSMotion.springTap(e.currentTarget);
                    onSelectColor(c);
                  }}
                  aria-label={`Colour ${c}`}
                  title={`Colour ${c}`}
                  aria-pressed={active}
                  style={{ background: bg }}
                  className={`ss-focus w-[18px] h-[18px] max-md:w-[26px] max-md:h-auto max-md:aspect-square max-md:min-w-[18px] rounded-full md:shrink-0 cursor-pointer transition-transform duration-200 ${
                    active
                      ? 'ss-color-selected scale-105'
                      : 'shadow-[inset_0_0_0_1px_rgba(0,0,0,0.22)] hover:scale-110'
                  }`}
                />
              );
            })}

            {/* Understated Custom Colour trigger */}
            <button
              type="button"
              onClick={(e) => {
                SSMotion.springTap(e.currentTarget);
                onOpenCustomColor();
              }}
              title="Custom colour"
              aria-label="Custom colour"
              aria-pressed={isCustomColor}
              className={`ss-focus relative w-[18px] h-[18px] max-md:w-[26px] max-md:h-auto max-md:aspect-square max-md:min-w-[18px] rounded-full md:shrink-0 grid place-items-center cursor-pointer transition-transform duration-200 ${
                isCustomColor
                  ? 'ss-color-selected'
                  : 'hover:scale-110'
              }`}
              style={{
                background:
                    'var(--brand-spectrum)',
                padding: '2.5px',
              }}
            >
              <span
                className="w-full h-full rounded-full block border border-[var(--bd)]"
                style={{ background: isCustomColor ? color : 'var(--cv)' }}
              />
            </button>
          </div>

          <div className="w-[1px] h-[18px] bg-[var(--bd)] mx-1 shrink-0" aria-hidden="true" />

          {/* Insert image & selection actions */}
          {!phone && imageBtn}
          <input
            ref={imgInputRef}
            id="imgfile"
            type="file"
            accept="image/*"
            aria-label="Choose an image to insert"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onInsertImage(f);
            }}
          />

          {!phone && groupBtn}
          {!phone && styleBtn}

          <div className="w-[1px] h-[18px] bg-[var(--bd)] mx-1 shrink-0 max-md:hidden" aria-hidden="true" />

          {/* Stroke sizes */}
          <div className="flex items-center gap-0.5 shrink-0">
            {SIZES.map((s) => {
              const active = size === s;
              const dotPx = s * 1.4 + 3;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={(e) => {
                    SSMotion.springTap(e.currentTarget);
                    onSelectSize(s);
                  }}
                  title={`Size ${s}`}
                  aria-label={`Size ${s}`}
                  aria-pressed={active}
                  className={`ss-focus w-8 h-8 max-md:h-[26px] rounded-full grid place-items-center shrink-0 transition-colors duration-200 cursor-pointer ${
                    active
                      ? 'bg-[color-mix(in_srgb,var(--ac)_18%,transparent)]'
                      : 'hover:bg-[var(--sel)]/70'
                  }`}
                >
                  <span
                    className="rounded-full block transition-all duration-200"
                    style={{
                      width: `${dotPx}px`,
                      height: `${dotPx}px`,
                      background: active ? 'var(--ac)' : 'var(--fg)',
                      opacity: active ? 1 : 0.45,
                      transform: active ? 'scale(1.1)' : 'scale(1)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          </div>

          {/* 4 Favourite Pen Slots */}
          <div className="flex shrink-0 items-center gap-0.5 border-l border-[var(--bd)] pl-1 ml-1 max-md:hidden">
            <div className="flex items-center gap-0.5 shrink-0">
            {favorites.map((fav, idx) => (
              <button
                key={idx}
                type="button"
                title={`Favourite pen ${idx + 1}: tap to use, hold or Shift-click to save`}
                aria-label={`Favourite pen ${idx + 1}: tap to use, hold to save the current pen`}
                onPointerDown={() => {
                  heldRef.current = false;
                  holdTimerRef.current = window.setTimeout(() => {
                    heldRef.current = true;
                    onSaveFavorite(idx);
                  }, 550);
                }}
                onPointerUp={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                onPointerLeave={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                onClick={(e) => {
                  if (heldRef.current) return;
                  SSMotion.springTap(e.currentTarget);
                  onUseFavorite(idx, e.shiftKey);
                }}
                className="ss-focus w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--sel)] transition-colors shrink-0 cursor-pointer"
              >
                {fav ? (
                  <span
                    className="w-3.5 h-3.5 rounded-full block border border-black/15 dark:border-white/20 transition-transform"
                    style={{
                      background: fav.c === 'ink' ? 'var(--fg)' : fav.c,
                      opacity: fav.t === 'hl' ? 0.55 : 1,
                    }}
                  />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full bg-[var(--sel)] border border-[var(--bd)] grid place-items-center">
                    <span className="w-1 h-1 rounded-full bg-[var(--mu)]/70" />
                  </span>
                )}
              </button>
            ))}
            </div>

            {!phone && settingsBtn}
          </div>
        </div>
      </div>
    </>
  );
};
