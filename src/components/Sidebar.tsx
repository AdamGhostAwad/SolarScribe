/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useEffect, useRef, useState } from 'react';
import { Notebook } from '../types/solarscribe';
import { SSMotion } from '../utils/motion';
import { ToolIcon } from './Icons';
import { useXmas } from '../utils/christmas';

interface SidebarProps {
  books: Notebook[];
  currentBookId: string;
  open: boolean;
  isOverlay: boolean;
  isDark: boolean;
  notebookTimeText: string;
  visitTimeText: string;
  footerMessage: string;
  onSelectBook: (id: string) => void;
  onNewBook: () => void;
  onDeleteBook: (id: string) => void;
  onOpenLibrary: () => void;
  trash: Notebook[];
  onRestoreBook: (id: string) => void;
  onPurgeBook: (id: string) => void;
  onImportPdf: (file: File) => void;
  onCloseSidebar: () => void;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  books,
  currentBookId,
  open,
  isOverlay,
  isDark,
  notebookTimeText,
  visitTimeText,
  footerMessage,
  onSelectBook,
  onNewBook,
  onDeleteBook,
  onOpenLibrary,
  trash,
  onRestoreBook,
  onPurgeBook,
  onImportPdf,
  onCloseSidebar,
  onToggleTheme,
}) => {
  const asideRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const armTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      SSMotion.scroll(el);
      return () => SSMotion.unscroll(el);
    }
  }, []);

  useEffect(() => {
    SSMotion.resize(listRef.current);
  }, [books.length]);

  useEffect(() => {
    if (!isOverlay || !open) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (asideRef.current?.contains(event.target)) return;
      if (event.target instanceof Element && event.target.closest('#sb')) return;
      onCloseSidebar();
    };

    document.addEventListener('pointerdown', closeOnOutsidePointer, true);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer, true);
  }, [isOverlay, onCloseSidebar, open]);

  useEffect(() => {
    return () => {
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
    };
  }, []);

  const handleDeleteClick = (e: React.MouseEvent, id: string, forever = false) => {
    e.stopPropagation();
    if (armedDeleteId === id) {
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
      setArmedDeleteId(null);
      if (forever) onPurgeBook(id);
      else onDeleteBook(id);
    } else {
      setArmedDeleteId(id);
      if (armTimerRef.current) window.clearTimeout(armTimerRef.current);
      armTimerRef.current = window.setTimeout(() => setArmedDeleteId(null), 2500);
    }
  };

  const xmas = useXmas();
  const brandIconCandidates = xmas
    ? [
        './branding/solarscribe-logo-xmas.svg',
        './branding/solarscribe-logo-xmas-192.png',
        './branding/solarscribe-logo.svg',
        './icons/icon-192.png',
      ]
    : ['./branding/solarscribe-logo.svg', './branding/solarscribe-logo-192.png', './icons/icon-192.png'];

  return (
    <>
      {isOverlay && (
        <div
          className={`pointer-events-none fixed inset-0 z-25 bg-black/25 backdrop-blur-[3px] md:hidden transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden="true"
        />
      )}
      <aside
        ref={asideRef}
        id="side"
        aria-label="Notebooks sidebar"
        aria-hidden={!open ? true : undefined}
        inert={!open}
        className={`shrink-0 select-none overflow-hidden ss-side rounded-[24px] ${
          isOverlay
            ? `fixed z-30 top-[max(10px,var(--st))] bottom-[max(10px,var(--sb))] left-[max(10px,var(--sl))] w-[264px] max-w-[calc(100vw-20px)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                open ? 'translate-x-0 opacity-100 shadow-[var(--sh)] !border-[var(--bd)]' : '-translate-x-[calc(100%+20px)] opacity-0 pointer-events-none'
              }`
            : `h-full transition-[width,margin,opacity,border-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                open ? 'w-[252px] mr-2.5 opacity-100' : 'w-0 mr-0 opacity-0 !border-0 !shadow-none pointer-events-none'
              }`
        }`}
      >
        <div
          className={`h-full flex flex-col p-2.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOverlay
              ? 'w-full'
              : `w-[252px] ${open ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-3'}`
          }`}
        >
          {/* Brand header */}
          <div className="flex items-center justify-between gap-2 px-2 pb-2.5 border-b border-[var(--bd)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                key={`${isDark ? 'dark' : 'light'}-${xmas ? 'xmas' : 'std'}`}
                src={brandIconCandidates[0]}
                alt=""
                aria-hidden="true"
                data-try="0"
                onError={(e) => {
                  const img = e.currentTarget;
                  const idx = Number(img.dataset.try || '0') + 1;
                  if (idx < brandIconCandidates.length) {
                    img.dataset.try = String(idx);
                    img.src = brandIconCandidates[idx];
                  } else {
                    img.style.display = 'none';
                  }
                }}
                className="w-[28px] h-[28px] shrink-0 rounded-[9px] object-contain"
              />
              <span className="text-[15.5px] font-semibold tracking-[-0.02em] text-[var(--fg)] whitespace-nowrap">
                Solarscribe
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isOverlay && (
                <>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    aria-label="Light or dark"
                    className="ss-focus w-8 h-8 rounded-full grid place-items-center text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
                  >
                    <ToolIcon name={isDark ? 'sun' : 'th'} className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onCloseSidebar}
                    title="Close sidebar"
                    aria-label="Close sidebar"
                    className="ss-focus w-8 h-8 rounded-full grid place-items-center text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
                  >
                    <ToolIcon name="sb" className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Notebooks section header */}
          <div className="flex items-center justify-between px-2 pt-3 pb-1.5">
            <span className="text-[11px] font-semibold tracking-[0.04em] uppercase text-[var(--mu)]">
              Notebooks
            </span>
            <button
              id="lib"
              type="button"
              onClick={() => {
                onOpenLibrary();
                if (isOverlay) onCloseSidebar();
              }}
              title="Library (L)"
              aria-label="Open library"
              className="ss-focus w-7 h-7 rounded-full grid place-items-center text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer ml-auto mr-1"
            >
              <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" rx="1.2" />
                <rect x="9" y="2" width="5" height="5" rx="1.2" />
                <rect x="2" y="9" width="5" height="5" rx="1.2" />
                <rect x="9" y="9" width="5" height="5" rx="1.2" />
              </svg>
            </button>
            <button
              id="nn"
              type="button"
              onClick={(e) => {
                SSMotion.springTap(e.currentTarget);
                onNewBook();
              }}
              title="New notebook"
              aria-label="New notebook"
              className="ss-focus w-7 h-7 rounded-full grid place-items-center text-[var(--mu)] hover:text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
            >
              <ToolIcon name="nn" className="w-4 h-4" />
            </button>
          </div>

          {/* Notebooks list with Lenis smooth scroll */}
          <div
            id="list"
            ref={listRef}
            className="flex-1 min-h-0 overflow-y-auto ss-scroll pr-0.5"
          >
            <div className="flex flex-col gap-0.5 py-0.5">
              {books.map((book) => {
                const active = book.id === currentBookId;
                const pageCount = book.pages?.length || 1;
                const isArmed = armedDeleteId === book.id;
                return (
                  <div
                    key={book.id}
                    className={`group relative flex items-center gap-2 rounded-[15px] px-3 py-2 text-[13px] transition-colors duration-200 cursor-pointer ${
                      active
                        ? 'bg-[var(--ac)] text-white font-semibold shadow-[0_1px_4px_color-mix(in_srgb,var(--ac)_28%,transparent)]'
                        : 'text-[var(--fg)] font-medium hover:bg-[var(--sel)]'
                    }`}
                    onClick={(e) => {
                      SSMotion.springTap(e.currentTarget);
                      onSelectBook(book.id);
                      if (isOverlay) onCloseSidebar();
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        SSMotion.springTap(e.currentTarget.parentElement);
                        onSelectBook(book.id);
                        if (isOverlay) onCloseSidebar();
                      }}
                      className="ss-focus flex-1 min-w-0 text-left flex items-baseline gap-1.5 bg-transparent border-0 p-0 text-inherit cursor-pointer"
                    >
                      <span className="truncate">{book.name || 'Untitled'}</span>
                      {pageCount > 1 && (
                        <span
                          className={`text-[11px] font-normal ss-tabular shrink-0 ${
                            active ? 'text-white/80' : 'text-[var(--mu)]'
                          }`}
                        >
                          · {pageCount}p
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteClick(e, book.id)}
                      title={isArmed ? `Confirm delete ${book.name || 'Untitled'}` : `Delete ${book.name || 'Untitled'}`}
                      aria-label={isArmed ? `Confirm delete ${book.name || 'Untitled'}` : `Delete ${book.name || 'Untitled'}`}
                      className={`ss-focus shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                        isArmed
                          ? 'opacity-100 bg-[#ff453a] text-white'
                          : active
                            ? 'opacity-70 hover:opacity-100 text-white hover:bg-white/20'
                            : 'opacity-0 group-hover:opacity-80 group-focus-within:opacity-80 hover:!opacity-100 text-[var(--mu)] hover:text-[#ff453a] hover:bg-[var(--sel)]'
                      }`}
                    >
                      {isArmed ? 'Delete?' : '✕'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {trash.length > 0 && (
            <div className="shrink-0 px-1 pb-1">
              <button
                type="button"
                aria-expanded={trashOpen}
                onClick={() => setTrashOpen((o) => !o)}
                className="ss-focus w-full flex items-center justify-between rounded-[12px] px-3 py-1.5 text-[12px] font-medium text-[var(--mu)] hover:bg-[var(--sel)] cursor-pointer"
              >
                <span>Recently deleted</span>
                <span className="ss-tabular">{trash.length}</span>
              </button>
              {trashOpen && (
                <div className="max-h-[150px] overflow-y-auto">
                  {trash.map((b) => (
                    <div key={b.id} className="flex items-center gap-1 px-3 py-1 text-[12px] text-[var(--fg)]">
                      <span className="flex-1 min-w-0 truncate">{b.name || 'Untitled'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreBook(b.id);
                          if (isOverlay) onCloseSidebar();
                        }}
                        aria-label={`Restore ${b.name || 'Untitled'}`}
                        className="ss-focus rounded-full px-2 py-0.5 text-[11px] font-semibold text-[var(--ac-text)] hover:bg-[var(--sel)] cursor-pointer"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteClick(e, b.id, true)}
                        aria-label={armedDeleteId === b.id ? `Confirm delete ${b.name || 'Untitled'} forever` : `Delete ${b.name || 'Untitled'} forever`}
                        title="Delete forever"
                        className={`ss-focus shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium cursor-pointer ${
                          armedDeleteId === b.id ? 'bg-[#ff453a] text-white' : 'text-[var(--mu)] hover:bg-[var(--sel)]'
                        }`}
                      >
                        {armedDeleteId === b.id ? 'Forever?' : '✕'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* Hairline-separated utility footer */}
          <div className="pt-2.5 mt-2 border-t border-[var(--bd)] flex flex-col gap-2.5">
            <button
              id="pdfImport"
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Import a PDF as a notebook"
              className="ss-focus w-full h-[36px] px-3 rounded-[15px] bg-[var(--sel)] hover:bg-[var(--bd)] text-[var(--fg)] text-[12.5px] font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
            >
              <ToolIcon name="pdf" className="w-4 h-4 text-[var(--ac-text)] shrink-0" />
              <span className="truncate">Import PDF notebook</span>
            </button>
            <input
              ref={fileRef}
              id="pdfpick"
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onImportPdf(f);
              }}
            />

            <div
              id="tstat"
              title={`Time in this notebook: ${notebookTimeText} · ${visitTimeText}`}
              className="px-2 flex flex-col gap-0.5 select-none"
            >
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="text-[var(--mu)]">Total time</span>
                <span className="font-medium text-[var(--fg)] ss-tabular">{notebookTimeText}</span>
              </div>
              <div className="text-[11px] text-[var(--mu)] ss-tabular truncate">{visitTimeText}</div>
            </div>

            <div
              id="foot"
              className="px-2 text-[11px] leading-[1.35] text-[var(--mu)] whitespace-nowrap truncate"
            >
              {footerMessage}
            </div>
            <nav aria-label="About Solarscribe" className="px-2 pt-0.5 flex gap-3 text-[11px] text-[var(--mu)]">
              <a className="ss-focus underline-offset-2 hover:underline" href="about.html">About</a>
              <a className="ss-focus underline-offset-2 hover:underline" href="help.html">Help</a>
              <a className="ss-focus underline-offset-2 hover:underline" href="privacy.html">Privacy</a>
            </nav>
          </div>
        </div>
      </aside>
    </>
  );
};
