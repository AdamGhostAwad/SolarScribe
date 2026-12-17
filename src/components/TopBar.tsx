/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React from 'react';
import { ToolIcon } from './Icons';

interface TopBarProps {
  bookName: string;
  statusText: string;
  canUndo: boolean;
  canRedo: boolean;
  isDark: boolean;
  cmdShortcut: string;
  undoShortcut: string;
  redoShortcut: string;
  onChangeName: (name: string) => void;
  onToggleSidebar: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenBgPanel: () => void;
  onOpenCmdPalette: () => void;
  onToggleTheme: () => void;
  onOpenExportMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  bookName,
  statusText,
  canUndo,
  canRedo,
  isDark,
  cmdShortcut,
  undoShortcut,
  redoShortcut,
  onChangeName,
  onToggleSidebar,
  onUndo,
  onRedo,
  onOpenBgPanel,
  onOpenCmdPalette,
  onToggleTheme,
  onOpenExportMenu,
}) => {
  return (
    <header
      id="top"
      className="pointer-events-none absolute z-20 inset-x-3 top-3 max-md:inset-x-2.5 max-md:top-[max(8px,var(--st))] flex items-center justify-between gap-2"
    >
      {/* Left: Floating Sidebar toggle */}
      <div className="pointer-events-auto shrink-0">
        <button
          id="sb"
          type="button"
          onClick={onToggleSidebar}
          title="Sidebar"
          aria-label="Sidebar"
          className="ss-surface ss-focus w-10 h-10 max-md:w-9 max-md:h-9 rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer active:scale-95"
        >
          <ToolIcon name="sb" />
        </button>
      </div>

      {/* Center: Floating Notebook title & sync status */}
      <div className="flex-1 min-w-0 flex justify-center">
        <div className="pointer-events-auto ss-surface h-10 max-md:h-9 px-3.5 max-md:px-3 rounded-full flex items-center gap-1.5 min-w-0 max-w-full">
          <div className="inline-grid items-center min-w-[40px] max-w-full">
            <span
              aria-hidden="true"
              className="col-start-1 row-start-1 invisible whitespace-pre text-[13.5px] font-semibold tracking-[-0.01em] px-1 py-0.5 truncate max-w-[220px]"
            >
              {bookName || 'Untitled'}
            </span>
            <input
              id="nm"
              type="text"
              size={1}
              value={bookName}
              onChange={(e) => onChangeName(e.target.value)}
              aria-label="Notebook name"
              spellCheck={false}
              placeholder="Untitled"
              className="col-start-1 row-start-1 w-full min-w-0 ss-focus bg-transparent border-0 text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--fg)] px-1 py-0.5 rounded-full hover:bg-[var(--sel)]/60 focus:bg-[var(--sel)] transition-colors outline-none"
            />
          </div>
          <span
            id="st"
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--mu)] whitespace-nowrap max-w-[200px]"
          >
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
              style={{
                background: /saving/i.test(statusText)
                  ? '#f5a524'
                  : /could not|another tab/i.test(statusText)
                    ? '#e5484d'
                    : 'var(--ac)',
              }}
            />
            <span className="hidden md:inline truncate">{statusText}</span>
          </span>
        </div>
      </div>

      {/* Right: Floating unified canvas action capsule */}
      <div className="pointer-events-auto ss-surface h-10 max-md:h-9 px-1.5 max-md:px-1 rounded-full flex items-center gap-0.5 shrink-0">
        <button
          id="un"
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={`Undo (${undoShortcut})`}
          aria-label={`Undo (${undoShortcut})`}
          className="ss-focus w-8 h-8 max-md:w-[30px] max-md:h-[30px] rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ToolIcon name="un" />
        </button>
        <button
          id="re"
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={`Redo (${redoShortcut})`}
          aria-label={`Redo (${redoShortcut})`}
          className="ss-focus w-8 h-8 max-md:w-[30px] max-md:h-[30px] rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ToolIcon name="re" />
        </button>

        <div className="h-4 w-[1px] bg-[var(--bd)] mx-1 max-md:mx-0.5 shrink-0" aria-hidden="true" />

        <button
          id="bgb"
          type="button"
          onClick={onOpenBgPanel}
          title="Canvas background and grid"
          aria-label="Canvas background and grid"
          className="ss-focus w-8 h-8 max-md:w-[30px] max-md:h-[30px] rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
        >
          <ToolIcon name="bgi" />
        </button>
        <button
          id="cm"
          type="button"
          onClick={onOpenCmdPalette}
          title={`Command palette (${cmdShortcut})`}
          aria-label={`Command palette (${cmdShortcut})`}
          className="ss-focus w-8 h-8 max-md:w-[30px] max-md:h-[30px] rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
        >
          <ToolIcon name="cm" />
        </button>
        <button
          id="th"
          type="button"
          onClick={onToggleTheme}
          title="Light or dark"
          aria-label="Light or dark"
          className="ss-focus hidden sm:grid w-8 h-8 rounded-full place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
        >
          <ToolIcon name={isDark ? 'sun' : 'th'} />
        </button>
        <button
          id="exb"
          type="button"
          onClick={onOpenExportMenu}
          title="Export and backup"
          aria-label="Export and backup"
          className="ss-focus w-8 h-8 max-md:w-[30px] max-md:h-[30px] rounded-full grid place-items-center text-[var(--fg)] hover:bg-[var(--sel)] transition-colors cursor-pointer"
        >
          <ToolIcon name="export" />
        </button>
      </div>
    </header>
  );
};
