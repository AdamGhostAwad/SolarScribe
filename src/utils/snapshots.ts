/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import type { CanvasItem } from '../types/solarscribe';

const TOKEN = '@@ss-img:';
const BIG = 2000; // only long picture strings are worth sharing

/**
 * Undo/redo snapshots of a page. Pictures are stored as data URLs that can be megabytes long, and a
 * snapshot is taken at the start of every stroke. Copying those strings each time made drawing on
 * picture-heavy pages stutter, so each distinct picture is kept once here and snapshots only hold a
 * short token for it.
 */
export class SnapshotPool {
  private byValue = new Map<string, number>();
  private byId = new Map<number, string>();
  private next = 1;

  get size(): number {
    return this.byId.size;
  }

  private token(v: string): string {
    let id = this.byValue.get(v);
    if (id === undefined) {
      id = this.next++;
      this.byValue.set(v, id);
      this.byId.set(id, v);
    }
    return TOKEN + id;
  }

  snap(items: CanvasItem[]): string {
    return JSON.stringify(items, (k, v) => (k === 'src' && typeof v === 'string' && v.length > BIG ? this.token(v) : v));
  }

  restore(s: string): CanvasItem[] {
    return JSON.parse(s, (k, v) => {
      if (k === 'src' && typeof v === 'string' && v.startsWith(TOKEN)) return this.byId.get(Number(v.slice(TOKEN.length))) ?? v;
      return v;
    }) as CanvasItem[];
  }

  /** Forget pictures that no live snapshot refers to any more. */
  prune(live: string[]): void {
    const keep = new Set<number>();
    for (const s of live) for (const m of s.matchAll(/@@ss-img:(\d+)/g)) keep.add(Number(m[1]));
    for (const [id, v] of this.byId) {
      if (!keep.has(id)) {
        this.byId.delete(id);
        this.byValue.delete(v);
      }
    }
  }
}
