/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { useEffect, useRef } from 'react';

interface Props {
  svg: string;
  title: string;
  onClose: () => void;
}

/** Shows a QR code for a notebook link. The code is always black on white so every scanner reads it. */
export function QrDialog({ svg, title, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 dark:bg-black/50 backdrop-blur-[4px] p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label="Notebook QR code" className="ss-surface ss-anim w-[min(360px,92vw)] rounded-[24px] p-5 flex flex-col items-center gap-3">
        <img src={src} alt={`QR code for the notebook “${title}”`} className="w-full aspect-square rounded-lg" />
        <p className="m-0 text-center text-[13px] text-[var(--mu)]">Scan with a phone camera to import “{title}”. The notebook is inside the code, so it works without a server.</p>
        <button ref={btn} type="button" onClick={onClose} className="min-h-[44px] px-5 rounded-full border border-[var(--bd)] bg-transparent text-[var(--fg)] text-[14px] cursor-pointer">
          Close
        </button>
      </div>
    </div>
  );
}
