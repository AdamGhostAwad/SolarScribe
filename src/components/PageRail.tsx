/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useEffect, useRef, useState } from 'react';
import { NotebookPage } from '../types/solarscribe';
import { paintThumbnail } from '../utils/canvasRenderer';
import { SSMotion } from '../utils/motion';
import { AnimatedPresence } from './AnimatedPresence';
import { ToolIcon } from './Icons';

interface PageRailProps {
  bookId: string;
  pages: NotebookPage[];
  /** Changes after every save so the open page's thumbnail can repaint. */
  rev: number;
  activePage: number;
  zoom: number;
  thumbsOpen: boolean;
  isFullscreen: boolean;
  onGoPage: (index: number) => void;
  onToggleThumbs: () => void;
  onAddPage: () => void;
  onRemovePage: () => void;
  onCopyPage: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomIn: () => void;
  onFitView: () => void;
  onToggleFullscreen: () => void;
  onReorderPage: (from: number, to: number) => void;
  onAddImagePages: (files: FileList) => void;
}

const PageThumbsDrawer: React.FC<{
  bookId: string;
  pages: NotebookPage[];
  rev: number;
  activePage: number;
  exiting: boolean;
  onExited: () => void;
  onGoPage: (idx: number) => void;
  onReorderPage: (from: number, to: number) => void;
  onAddImagePages: (files: FileList) => void;
}> = ({
  bookId,
  pages,
  rev,
  activePage,
  exiting,
  onExited,
  onGoPage,
  onReorderPage,
  onAddImagePages,
}) => {
  const thumbListRef = useRef<HTMLDivElement>(null);
  const thumbPanelRef = useRef<HTMLDivElement>(null);
  const imgPageRef = useRef<HTMLInputElement>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = thumbPanelRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { x: 18, y: 0, scale: 0.96, origin: 'center right', duration: 0.28 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current(), { x: 16, y: 0, scale: 0.96, duration: 0.18 });
    }
  }, [exiting]);

  useEffect(() => {
    const list = thumbListRef.current;
    if (list) {
      SSMotion.scroll(list);
      return () => SSMotion.unscroll(list);
    }
  }, []);

  useEffect(() => {
    SSMotion.resize(thumbListRef.current);
  }, [pages.length]);

  return (
    <div
      id="pgthumbs"
      ref={thumbPanelRef}
      aria-label="Page thumbnails"
      className={`ss-surface ss-anim absolute z-15 right-[68px] top-[62px] max-h-[calc(100%-148px)] max-md:right-[60px] max-md:top-[52px] max-md:max-h-[calc(100%-174px)] w-[118px] rounded-[24px] p-2.5 flex flex-col gap-1.5 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[var(--bd)]">
        <span className="text-[11px] font-semibold text-[var(--mu)]">Pages</span>
        <button
          type="button"
          disabled={activePage <= 0}
          onClick={() => onReorderPage(activePage, activePage - 1)}
          title="Move this page earlier"
          aria-label="Move this page earlier"
          className="ss-focus w-6 h-6 rounded-full grid place-items-center text-[12px] text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-35 cursor-pointer"
        >
          ↑
        </button>
        <button
          type="button"
          disabled={activePage >= pages.length - 1}
          onClick={() => onReorderPage(activePage, activePage + 1)}
          title="Move this page later"
          aria-label="Move this page later"
          className="ss-focus w-6 h-6 rounded-full grid place-items-center text-[12px] text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-35 cursor-pointer"
        >
          ↓
        </button>
        <button
          id="pgimg"
          type="button"
          onClick={() => imgPageRef.current?.click()}
          title="Add image as page"
          aria-label="Add image as page"
          className="ss-focus w-6 h-6 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
        >
          <ToolIcon name="image" className="w-3.5 h-3.5" />
        </button>
        <input
          ref={imgPageRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onAddImagePages(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <div ref={thumbListRef} className="flex-1 min-h-0 overflow-y-auto ss-no-scrollbar">
        <div className="flex flex-col items-center gap-2 py-1">
          {pages.map((pg, idx) => (
            <ThumbnailCard
              key={pg.id}
              bookId={bookId}
              page={pg}
              index={idx}
              isActive={idx === activePage}
              rev={idx === activePage ? rev : 0}
              isDragging={dragIdx === idx}
              isDropBefore={dropIdx === idx}
              onSelect={() => onGoPage(idx)}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setDropIdx(idx);
              }}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderPage(dragIdx, idx);
                }
                setDragIdx(null);
                setDropIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setDropIdx(null);
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const JumpPagePopover: React.FC<{
  pageCount: number;
  initialVal: string;
  exiting: boolean;
  onExited: () => void;
  onJump: (pageIndex: number) => void;
  onClose: () => void;
}> = ({ pageCount, initialVal, exiting, onExited, onJump, onClose }) => {
  const [jumpVal, setJumpVal] = useState(initialVal);
  const popRef = useRef<HTMLFormElement>(null);

  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  useEffect(() => {
    const el = popRef.current;
    if (!exiting) {
      SSMotion.popIn(el, { x: 14, y: 0, scale: 0.94, origin: 'center right', duration: 0.24 });
    } else {
      SSMotion.popOut(el, () => onExitedRef.current(), { x: 12, y: 0, scale: 0.95, duration: 0.16 });
    }
  }, [exiting]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(jumpVal);
    if (Number.isInteger(n) && n >= 1 && n <= pageCount) {
      onJump(n - 1);
      onClose();
    }
  };

  return (
    <div
      className={`absolute z-25 right-[68px] max-md:right-[60px] top-1/2 -translate-y-1/2 ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <form
        ref={popRef}
        onSubmit={handleJumpSubmit}
        className="ss-surface ss-anim rounded-full px-3 py-1.5 flex items-center gap-2"
      >
        <label className="text-[11.5px] text-[var(--mu)] whitespace-nowrap" htmlFor="pgjump-input">
          Page
        </label>
        <input
          id="pgjump-input"
          type="number"
          min={1}
          max={pageCount}
          autoFocus
          value={jumpVal}
          onChange={(e) => setJumpVal(e.target.value)}
          onBlur={onClose}
          className="w-12 h-7 px-1.5 rounded-full border border-[var(--bd)] bg-[var(--cv)] text-[var(--fg)] text-[12px] ss-mono text-center outline-none focus:border-[var(--ac)]"
        />
        <button
          type="submit"
          onMouseDown={(e) => e.preventDefault()}
          className="h-7 px-3 rounded-full bg-[var(--ac)] text-white text-[12px] font-medium cursor-pointer active:scale-95 transition-transform"
        >
          Go
        </button>
      </form>
    </div>
  );
};

export const PageRail: React.FC<PageRailProps> = ({
  bookId,
  pages,
  rev,
  activePage,
  zoom,
  thumbsOpen,
  isFullscreen,
  onGoPage,
  onToggleThumbs,
  onAddPage,
  onRemovePage,
  onCopyPage,
  onZoomOut,
  onZoomReset,
  onZoomIn,
  onFitView,
  onToggleFullscreen,
  onReorderPage,
  onAddImagePages,
}) => {
  const [jumpOpen, setJumpOpen] = useState(false);
  const pageCount = Math.max(1, pages.length);

  return (
    <>
      <AnimatedPresence show={thumbsOpen}>
        {({ exiting, finishExit }) => (
          <PageThumbsDrawer
            bookId={bookId}
            pages={pages}
            rev={rev}
            activePage={activePage}
            exiting={exiting}
            onExited={finishExit}
            onGoPage={onGoPage}
            onReorderPage={onReorderPage}
            onAddImagePages={onAddImagePages}
          />
        )}
      </AnimatedPresence>

      <AnimatedPresence show={jumpOpen}>
        {({ exiting, finishExit }) => (
          <JumpPagePopover
            pageCount={pageCount}
            initialVal={String(activePage + 1)}
            exiting={exiting}
            onExited={finishExit}
            onJump={onGoPage}
            onClose={() => setJumpOpen(false)}
          />
        )}
      </AnimatedPresence>

      {/* Right-side unified Page & View rail */}
      <nav
        id="pagebar"
        aria-label="Page and view controls"
        className="ss-surface absolute z-15 right-3 max-md:right-2.5 top-1/2 -translate-y-1/2 max-md:top-[calc(50%-32px)] w-[46px] max-h-[calc(100%-156px)] max-md:max-h-[calc(100%-178px)] overflow-y-auto ss-no-scrollbar rounded-full py-2 px-1 flex flex-col items-center gap-0.5"
      >
        <button
          id="pgprev"
          type="button"
          disabled={activePage <= 0}
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onGoPage(activePage - 1);
          }}
          title="Previous page"
          aria-label="Previous page"
          className="ss-focus w-9 h-7 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="chevUp" className="w-4 h-4" />
        </button>

        <button
          id="pgcount"
          type="button"
          onClick={() => setJumpOpen((v) => !v)}
          title="Current page; click to jump"
          aria-label="Current page; click to jump"
          className="ss-focus w-full py-1 rounded-full text-[10.5px] font-semibold ss-mono text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {activePage + 1}/{pageCount}
        </button>

        <button
          id="pgnext"
          type="button"
          disabled={activePage >= pageCount - 1}
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onGoPage(activePage + 1);
          }}
          title="Next page"
          aria-label="Next page"
          className="ss-focus w-9 h-7 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="chevDown" className="w-4 h-4" />
        </button>

        <button
          id="pgthumbbtn"
          type="button"
          aria-pressed={thumbsOpen}
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onToggleThumbs();
          }}
          title="Page thumbnails"
          aria-label="Page thumbnails"
          className={`ss-focus w-9 h-8 rounded-full grid place-items-center transition-colors duration-200 cursor-pointer shrink-0 ${
            thumbsOpen ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          <ToolIcon name="thumbs" className="w-4 h-4" />
        </button>

        <button
          id="pgadd"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onAddPage();
          }}
          title="Add blank page"
          aria-label="Add blank page"
          className="ss-focus w-9 h-8 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="addPage" className="w-4 h-4" />
        </button>

        <button
          id="pgremove"
          type="button"
          disabled={pageCount <= 1}
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onRemovePage();
          }}
          title="Remove current page"
          aria-label="Remove current page"
          className="ss-focus w-9 h-8 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="trash" className="w-4 h-4" />
        </button>

        <button
          id="pgcopy"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onCopyPage();
          }}
          title="Copy page to another notebook"
          aria-label="Copy page to another notebook"
          className="ss-focus w-9 h-8 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="copyPage" className="w-4 h-4" />
        </button>

        <div className="w-6 h-[1px] bg-[var(--bd)] my-1 shrink-0" aria-hidden="true" />

        <button
          id="pgzoomout"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onZoomOut();
          }}
          title="Zoom out"
          aria-label="Zoom out"
          className="ss-focus w-9 h-7 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="zoomOut" className="w-4 h-4" />
        </button>

        <button
          id="pgzoomlevel"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onZoomReset();
          }}
          title="Zoom level; click to reset"
          aria-label="Zoom level; click to reset"
          className="ss-focus w-full py-0.5 rounded-full text-[10.5px] font-semibold ss-mono text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          id="pgzoomin"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onZoomIn();
          }}
          title="Zoom in"
          aria-label="Zoom in"
          className="ss-focus w-9 h-7 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="zoomIn" className="w-4 h-4" />
        </button>

        <button
          id="pgfit"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onFitView();
          }}
          title="Fit page to view"
          aria-label="Fit page to view"
          className="ss-focus w-9 h-8 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer shrink-0"
        >
          <ToolIcon name="fit" className="w-4 h-4" />
        </button>

        <button
          id="pgfullscreen"
          type="button"
          onClick={(e) => {
            SSMotion.springTap(e.currentTarget);
            onToggleFullscreen();
          }}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen page view'}
          aria-label="Fullscreen page view"
          className={`ss-focus w-9 h-8 rounded-full grid place-items-center transition-colors duration-200 cursor-pointer shrink-0 ${
            isFullscreen ? 'bg-[var(--ac)] text-white' : 'text-[var(--fg)] hover:bg-[var(--sel)]'
          }`}
        >
          <ToolIcon name="fullscreen" className="w-4 h-4" />
        </button>
      </nav>
    </>
  );
};

interface ThumbnailCardProps {
  bookId: string;
  page: NotebookPage;
  index: number;
  isActive: boolean;
  rev: number;
  isDragging: boolean;
  isDropBefore: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

const ThumbnailCard: React.FC<ThumbnailCardProps> = ({
  bookId,
  page,
  index,
  isActive,
  rev,
  isDragging,
  isDropBefore,
  onSelect,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const cvRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    paintThumbnail(bookId, page, cv, () => {
      if (cvRef.current) paintThumbnail(bookId, page, cvRef.current);
    });
  }, [bookId, page, page.items.length, page.pdfImage, rev]);

  return (
    <button
      type="button"
      draggable
      onClick={(e) => {
        SSMotion.springTap(e.currentTarget);
        onSelect();
      }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      title={`Page ${index + 1} · drag to reorder`}
      aria-label={`Page ${index + 1}`}
      className={`ss-focus relative w-[88px] flex flex-col items-center gap-1 rounded-[15px] p-1 border-0 bg-transparent cursor-pointer transition-all duration-200 ${
        isDragging ? 'opacity-40 scale-95' : 'opacity-100'
      } ${isDropBefore ? 'ring-2 ring-[var(--ac)]' : ''}`}
    >
      <canvas
        ref={cvRef}
        width={168}
        height={218}
        className={`w-[84px] h-[109px] rounded-[13px] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.16)] border-2 transition-colors duration-200 ${
          isActive ? 'border-[var(--ac)]' : 'border-transparent hover:border-[var(--bd)]'
        }`}
      />
      <span className={`text-[10px] font-semibold ss-tabular transition-colors ${isActive ? 'text-[var(--ac-text)]' : 'text-[var(--mu)]'}`}>
        {index + 1}
      </span>
    </button>
  );
};
