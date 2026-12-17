/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Notebook } from '../types/solarscribe';
import { paintThumbnail } from '../utils/canvasRenderer';

interface LibraryProps {
  books: Notebook[];
  activeId: string;
  /** Changes after each save so covers repaint after edits. */
  rev: number;
  onOpen: (id: string) => void;
  onNew: () => void;
  onTogglePin: (id: string) => void;
  onClose: () => void;
}

/** Pinned notebooks first (most recently pinned on top), the rest in their usual order. */
export function orderLibrary(books: Notebook[]): Notebook[] {
  const pinned = books.filter((b) => b.pin).sort((a, b) => (b.pin || 0) - (a.pin || 0));
  return [...pinned, ...books.filter((b) => !b.pin)];
}

const Cover: React.FC<{ book: Notebook; rev: number }> = ({ book, rev }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tick, setTick] = useState(0);
  const page = book.pages[0];
  useEffect(() => {
    if (ref.current && page) paintThumbnail(book.id, page, ref.current, () => setTick((n) => n + 1));
  }, [book.id, page, page?.items.length, page?.pdfImage, rev, tick]);
  return (
    <canvas
      ref={ref}
      width={320}
      height={416}
      aria-hidden="true"
      className="w-full aspect-[320/416] rounded-[14px] bg-white shadow-[0_1px_6px_rgba(0,0,0,0.18)]"
    />
  );
};

export const Library: React.FC<LibraryProps> = ({ books, activeId, rev, onOpen, onNew, onTogglePin, onClose }) => {
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = orderLibrary(books);
    return needle ? all.filter((b) => (b.name || 'Untitled').toLowerCase().includes(needle)) : all;
  }, [books, q]);

  return (
    <div
      id="library"
      role="dialog"
      aria-modal="true"
      aria-label="Library"
      className="absolute inset-0 z-[60] flex flex-col bg-[var(--bg)] text-[var(--fg)]"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-3 px-5 pt-5 pb-3 shrink-0">
        <h2 className="text-[22px] font-semibold tracking-tight">Library</h2>
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          placeholder="Search notebooks"
          aria-label="Search notebooks"
          className="ss-focus flex-1 max-w-[360px] ml-2 rounded-full bg-[var(--sel)] px-4 py-2 text-[14px] outline-none"
        />
        <span className="flex-1" />
        <button
          type="button"
          onClick={onClose}
          className="ss-focus rounded-full bg-[var(--sel)] px-4 py-2 text-[13px] font-semibold cursor-pointer"
        >
          Done
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <ul className="grid gap-x-5 gap-y-6 grid-cols-[repeat(auto-fill,minmax(150px,1fr))] list-none p-0 m-0">
          {!q && (
            <li>
              <button
                type="button"
                onClick={onNew}
                className="ss-focus w-full aspect-[320/416] rounded-[14px] border-2 border-dashed border-[var(--bd)] grid place-items-center text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] cursor-pointer"
                aria-label="New notebook"
              >
                <span className="text-center">
                  <span className="block text-[34px] leading-none">+</span>
                  <span className="block mt-1 text-[13px] font-medium">New notebook</span>
                </span>
              </button>
            </li>
          )}
          {shown.map((b) => (
            <li key={b.id} className="relative group">
              <button
                type="button"
                onClick={() => onOpen(b.id)}
                aria-label={`Open ${b.name || 'Untitled'}`}
                className={`ss-focus block w-full text-left rounded-[16px] p-1 cursor-pointer ${
                  b.id === activeId ? 'ring-2 ring-[var(--ac)]' : 'hover:bg-[var(--sel)]'
                }`}
              >
                <Cover book={b} rev={rev} />
                <span className="block mt-2 px-1 text-[14px] font-semibold truncate">{b.name || 'Untitled'}</span>
                <span className="block px-1 text-[12px] text-[var(--mu)]">
                  {b.pages.length} {b.pages.length === 1 ? 'page' : 'pages'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onTogglePin(b.id)}
                aria-label={b.pin ? `Unpin ${b.name || 'Untitled'}` : `Pin ${b.name || 'Untitled'}`}
                aria-pressed={!!b.pin}
                title={b.pin ? 'Unpin' : 'Pin to top'}
                className={`ss-focus absolute top-2 right-2 w-8 h-8 rounded-full grid place-items-center text-[16px] cursor-pointer shadow ${
                  b.pin ? 'bg-[var(--ac)] text-white' : 'bg-white/90 text-neutral-700 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                }`}
              >
                {b.pin ? '★' : '☆'}
              </button>
            </li>
          ))}
        </ul>
        {q && !shown.length && <p className="mt-10 text-center text-[var(--mu)]">No notebooks match “{q}”.</p>}
      </div>
    </div>
  );
};
