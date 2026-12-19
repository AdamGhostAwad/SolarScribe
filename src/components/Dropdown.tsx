/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface DropdownOption<T extends string | number> {
  value: T;
  label: string;
  /** Shown in this typeface, so a font menu previews each font. */
  fontFamily?: string;
}

interface DropdownProps<T extends string | number> {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  /** "field" fills its row (settings panels); "pill" is compact and borderless (toolbars). */
  variant?: 'field' | 'pill';
  className?: string;
}

/** A menu that matches the rest of the interface, in place of the browser's own select list. */
export function Dropdown<T extends string | number>({ label, value, options, onChange, variant = 'field', className = '' }: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const uid = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  const hadFocus = useRef(false);
  const activeRef = useRef(0);
  activeRef.current = active;

  const show = () => {
    hadFocus.current = document.activeElement === btnRef.current; // in a text bar the caret must stay in the text
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus && hadFocus.current) btnRef.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    onChange(options[i].value);
    close();
  };

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 10;
    const above = r.top - 10;
    const up = below < 190 && above > below;
    const maxH = Math.max(120, Math.min(300, up ? above : below));
    const width = Math.max(r.width, variant === 'pill' ? 168 : r.width);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
    setBox({ left, top: up ? r.top - 6 : r.bottom + 6, width, maxH });
  }, [open, variant]);

  // The list sits above everything, so clicks outside it, scrolling and resizing close it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!listRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false);
    };
    const onAway = () => setOpen(false);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onAway);
    window.addEventListener('blur', onAway);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onAway);
      window.removeEventListener('blur', onAway);
    };
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // While the list is open the keys drive it, wherever focus happens to be (a text bar keeps focus in its text).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      const a = activeRef.current;
      if (e.key === 'ArrowDown') {
        stop();
        setActive(Math.min(options.length - 1, a + 1));
      } else if (e.key === 'ArrowUp') {
        stop();
        setActive(Math.max(0, a - 1));
      } else if (e.key === 'Home') {
        stop();
        setActive(0);
      } else if (e.key === 'End') {
        stop();
        setActive(options.length - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        stop();
        choose(a);
      } else if (e.key === 'Escape') {
        stop();
        close();
      } else if (e.key === 'Tab') {
        setOpen(false);
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        stop();
        const k = e.key.toLowerCase();
        const next = options.findIndex((o, n) => n > a && o.label.toLowerCase().startsWith(k));
        const j = next >= 0 ? next : options.findIndex((o) => o.label.toLowerCase().startsWith(k));
        if (j >= 0) setActive(j);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, options]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    }
  };

  const field = variant === 'field';
  const host = typeof document !== 'undefined' ? document.getElementById('app') || document.body : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined}
        aria-activedescendant={open ? `${uid}-${active}` : undefined}
        title={label}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onKeyDown}
        className={`ss-focus flex items-center justify-between gap-2 cursor-pointer text-[var(--fg)] ${
          field
            ? 'w-full h-9 px-3 rounded-[12px] bg-[var(--sel)] text-[13px] font-medium'
            : 'h-7 px-2.5 rounded-full text-[12px] font-medium hover:bg-[var(--sel)]'
        } ${className}`}
      >
        <span className="truncate" style={current?.fontFamily ? { fontFamily: current.fontFamily } : undefined}>
          {current?.label}
        </span>
        <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0 text-[var(--mu)]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 4.5 6 7.5l3-3" />
        </svg>
      </button>
      {open && box && host
        ? createPortal(
            <ul
              ref={listRef}
              id={`${uid}-list`}
              role="listbox"
              aria-label={label}
              style={{ position: 'fixed', left: box.left, top: box.top, width: box.width, maxHeight: box.maxH, transform: box.top < (btnRef.current?.getBoundingClientRect().top ?? 0) ? 'translateY(-100%)' : undefined }}
              onMouseDown={(e) => e.preventDefault()}
              className="ss-surface ss-dd-list ss-scroll z-[300] m-0 list-none overflow-y-auto rounded-[16px] p-1"
            >
              {options.map((o, i) => (
                <li
                  key={String(o.value)}
                  id={`${uid}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  data-active={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={`flex items-center justify-between gap-3 rounded-[10px] px-3 py-1.5 text-[13px] cursor-pointer text-[var(--fg)] ${
                    i === active ? 'bg-[var(--sel)]' : ''
                  }`}
                >
                  <span className="truncate" style={o.fontFamily ? { fontFamily: o.fontFamily, fontSize: 15 } : undefined}>
                    {o.label}
                  </span>
                  {o.value === value && (
                    <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0 text-[var(--ac-text)]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m2.5 6.3 2.4 2.4 4.6-5" />
                    </svg>
                  )}
                </li>
              ))}
            </ul>,
            host
          )
        : null}
    </>
  );
}

/** An on/off switch, in place of a browser checkbox. */
export const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`ss-focus relative shrink-0 w-[38px] h-[22px] rounded-full cursor-pointer transition-colors ${checked ? 'bg-[var(--ac)]' : 'bg-[var(--bd)]'}`}
  >
    <span className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
  </button>
);
