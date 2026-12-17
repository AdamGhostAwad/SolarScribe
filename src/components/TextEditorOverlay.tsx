/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useEffect, useRef, useState } from 'react';
import { FontKey, TextItem, ViewState } from '../types/solarscribe';
import { SSMotion } from '../utils/motion';
import { FD, FDL, resolveInkColor } from '../utils/theme';

interface TextEditorOverlayProps {
  item: TextItem;
  isNew: boolean;
  view: ViewState;
  inkHex: string;
  canvasWidth: number;
  canvasHeight: number;
  onCommit: (next: TextItem | null, isNew: boolean) => void;
}

const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96];

let measureCanvasCtx: CanvasRenderingContext2D | null = null;
function getMeasure(): CanvasRenderingContext2D | null {
  if (!measureCanvasCtx && typeof document !== 'undefined') {
    measureCanvasCtx = document.createElement('canvas').getContext('2d');
  }
  return measureCanvasCtx;
}

export const TextEditorOverlay: React.FC<TextEditorOverlayProps> = ({
  item,
  isNew,
  view,
  inkHex,
  canvasWidth,
  canvasHeight,
  onCommit,
}) => {
  const [text, setText] = useState(item.s);
  const [font, setFont] = useState<FontKey>(item.f || 'sans');
  const [fontSize, setFontSize] = useState<number>(item.z || 24);
  const [bold, setBold] = useState(!!item.bold);
  const [italic, setItalic] = useState(!!item.italic);
  const [underline, setUnderline] = useState(!!item.underline);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const committedRef = useRef(false);

  const scaledSize = fontSize * view.z;
  const lines = text.split('\n');
  const m = getMeasure();
  let maxTextWidth = 100;
  if (m) {
    m.font = `${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}${scaledSize}px ${FD[font]}`;
    maxTextWidth = Math.max(100, ...lines.map((l) => m.measureText(l).width));
  }
  const taWidth = Math.min(maxTextWidth + 20, Math.max(120, canvasWidth - 24));
  const taHeight = Math.max(scaledSize * 1.5, lines.length * scaledSize * 1.3 + 8);

  const left = view.x + item.x * view.z - 2;
  const top = view.y + item.y * view.z - 2;

  const barWidth = 310;
  const barHeight = 36;
  const barLeft = Math.max(8, Math.min(left, canvasWidth - barWidth - 8));
  const barTop =
    top - barHeight - 8 < 52
      ? Math.min(canvasHeight - barHeight - 16, top + Math.max(taHeight, scaledSize) + 8)
      : top - barHeight - 8;

  const finish = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    if (!text.trim()) {
      onCommit(null, isNew);
      return;
    }
    const next: TextItem = {
      ...item,
      s: text,
      f: font,
      z: fontSize,
      bold,
      italic,
      underline,
      hide: 0,
    };
    if (next.er && (font !== item.f || fontSize !== item.z || bold !== !!item.bold || italic !== !!item.italic)) {
      delete next.er;
    }
    onCommit(next, isNew);
  };

  useEffect(() => {
    SSMotion.popIn(barRef.current, 4);
    taRef.current?.focus();
  }, []);

  return (
    <>
      <div
        id="text-format-bar"
        ref={barRef}
        style={{ left: barLeft, top: Math.max(8, barTop) }}
        onMouseDown={(e) => e.preventDefault()}
        className="ss-surface absolute z-30 h-[38px] px-2 rounded-full flex items-center gap-1"
      >
        <select
          aria-label="Font style"
          title="Font style"
          value={font}
          onChange={(e) => setFont(e.target.value as FontKey)}
          className="h-7 px-2 rounded-full bg-transparent text-[var(--fg)] text-[12px] font-medium outline-none cursor-pointer hover:bg-[var(--sel)]"
        >
          {FDL.map(([k, label]) => (
            <option key={k} value={k} className="bg-[var(--cv)] text-[var(--fg)]">
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="Font size"
          title="Font size"
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="h-7 px-1.5 rounded-full bg-transparent text-[var(--fg)] text-[12px] ss-mono outline-none cursor-pointer hover:bg-[var(--sel)]"
        >
          {FONT_SIZES.map((n) => (
            <option key={n} value={n} className="bg-[var(--cv)] text-[var(--fg)]">
              {n} px
            </option>
          ))}
        </select>

        <div className="w-[1px] h-4 bg-[var(--bd)] mx-0.5" aria-hidden="true" />

        <button
          type="button"
          title="Bold"
          aria-label="Bold"
          aria-pressed={bold}
          onClick={() => setBold((v) => !v)}
          className={`w-7 h-7 rounded-full text-[12.5px] font-bold cursor-pointer transition-colors ${
            bold ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          B
        </button>
        <button
          type="button"
          title="Italic"
          aria-label="Italic"
          aria-pressed={italic}
          onClick={() => setItalic((v) => !v)}
          className={`w-7 h-7 rounded-full text-[12.5px] italic cursor-pointer transition-colors ${
            italic ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          I
        </button>
        <button
          type="button"
          title="Underline"
          aria-label="Underline"
          aria-pressed={underline}
          onClick={() => setUnderline((v) => !v)}
          className={`w-7 h-7 rounded-full text-[12.5px] underline cursor-pointer transition-colors ${
            underline ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          U
        </button>
      </div>

      <textarea
        ref={taRef}
        className="absolute z-25 bg-transparent border-[1.5px] border-dashed border-[var(--ac)] rounded-[4px] outline-none resize-none overflow-hidden p-0 m-0 whitespace-pre"
        spellCheck={false}
        dir="auto"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          window.setTimeout(() => {
            if (!barRef.current?.contains(document.activeElement)) finish();
          }, 0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            finish();
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            setBold((v) => !v);
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
            e.preventDefault();
            setItalic((v) => !v);
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
            e.preventDefault();
            setUnderline((v) => !v);
          }
        }}
        style={{
          left,
          top,
          width: taWidth,
          height: taHeight,
          fontSize: `${scaledSize}px`,
          fontFamily: FD[font],
          fontWeight: bold ? 700 : 400,
          fontStyle: italic ? 'italic' : 'normal',
          textDecoration: underline ? 'underline' : 'none',
          color: resolveInkColor(item.c || 'ink', inkHex),
          lineHeight: 1.3,
        }}
      />
    </>
  );
};
