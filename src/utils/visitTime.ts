import type { NotebookTime } from '../types/solarscribe';

/** Fresh time record for a notebook (current format). */
export function newVisitTime(): NotebookTime {
  return { total: 0, cur: 0, prev: 0, visits: 1, v: 2 };
}

const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0);

/**
 * Call once per app load (and for imported notebooks). Moves "this visit" into "last visit" and
 * starts this visit at 0, so the two numbers in the sidebar stop being the same.
 * Old data (no `v`) never reset `cur`, so it only ever repeated `total`; it is not a real visit and
 * is dropped instead of being shown as "Last".
 */
export function rollVisit(book: { time?: NotebookTime }): void {
  const t = book.time;
  if (!t || typeof t !== 'object') return;
  const total = num(t.total);
  const cur = num(t.cur);
  const legacy = t.v !== 2;
  const used = !legacy && cur > 0;
  book.time = {
    total,
    cur: 0,
    prev: used ? Math.min(cur, total || cur) : num(t.prev),
    visits: Math.max(1, num(t.visits)) + (used ? 1 : 0),
    v: 2,
  };
}
