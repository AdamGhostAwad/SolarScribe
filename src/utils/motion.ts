/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import gsap from 'gsap';
import Lenis from 'lenis';
import { ViewState } from '../types/solarscribe';
import { spring } from './springs';

const lenisMap = new WeakMap<HTMLElement, Lenis>();
const lenisSet = new Set<Lenis>();
let tickerWired = false;
let activeCameraTween: gsap.core.Tween | null = null;

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function ensureTicker() {
  if (tickerWired) return;
  tickerWired = true;
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time) => {
    const ms = time * 1000;
    lenisSet.forEach((l) => l.raf(ms));
  });
}

/** Reads where an element is right now (mid-animation) so a new animation can continue from it. */
function captureState(el: HTMLElement, fallback: { opacity: string; transform: string }): Keyframe {
  if (el.getAnimations().length === 0) return fallback;
  const cs = getComputedStyle(el);
  const state = { opacity: cs.opacity, transform: cs.transform === 'none' ? 'none' : cs.transform };
  el.getAnimations().forEach((a) => a.cancel());
  return state;
}

export interface PopOptions {
  x?: number;
  y?: number;
  scale?: number;
  origin?: string;
  duration?: number;
  ease?: string;
}

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN = 'cubic-bezier(0.64, 0, 0.78, 0)';

export const SSMotion = {
  scroll(el: HTMLElement | null, opts?: Record<string, unknown>): Lenis | null {
    if (!el || prefersReducedMotion() || (el.id !== 'list' && !el.dataset.smooth)) return null;
    ensureTicker();
    const existing = lenisMap.get(el);
    if (existing) {
      existing.resize();
      return existing;
    }
    const lenis = new Lenis({
      wrapper: el,
      content: (el.firstElementChild as HTMLElement) || el,
      smoothWheel: true,
      lerp: 0.14,
      wheelMultiplier: 0.95,
      syncTouch: false,
      autoResize: true,
      ...opts,
    });
    lenisMap.set(el, lenis);
    lenisSet.add(lenis);
    return lenis;
  },

  unscroll(el: HTMLElement | null) {
    if (!el) return;
    const lenis = lenisMap.get(el);
    if (!lenis) return;
    try {
      lenis.destroy();
    } catch {
      // ignore
    }
    lenisMap.delete(el);
    lenisSet.delete(lenis);
  },

  resize(el: HTMLElement | null) {
    const lenis = el ? lenisMap.get(el) : null;
    if (lenis) lenis.resize();
  },

  scrollTo(el: HTMLElement | null, target: HTMLElement | null, offset = 0) {
    if (!el || !target) return;
    const lenis = lenisMap.get(el);
    if (lenis && !prefersReducedMotion()) {
      lenis.scrollTo(target, { offset, duration: 0.34 });
      return;
    }
    target.scrollIntoView({ block: 'nearest' });
  },

  /**
   * Springs a surface in. If it is interrupted mid-flight (a quick close/re-open) the new
   * animation starts from where the element currently is instead of snapping back.
   */
  popIn(el: HTMLElement | null, opts: number | PopOptions = {}) {
    if (!el) return null;
    const cfg: PopOptions = typeof opts === 'number' ? { y: opts } : opts;
    if (prefersReducedMotion()) return null;
    const from = captureState(el, {
      opacity: '0',
      transform: `translate(${cfg.x ?? 0}px, ${cfg.y ?? 8}px) scale(${cfg.scale ?? 0.94})`,
    });
    el.style.transformOrigin = cfg.origin || 'center center';
    const sp = spring('smooth');
    return el.animate(
      [from, { opacity: 1, transform: 'none' }],
      { duration: cfg.duration ? Math.round(cfg.duration * 1000) + 120 : sp.duration, easing: cfg.ease || sp.easing, fill: 'backwards' }
    );
  },

  popOut(el: HTMLElement | null, onComplete: () => void, opts: PopOptions = {}) {
    if (!el || prefersReducedMotion()) {
      onComplete();
      return null;
    }
    const from = captureState(el, { opacity: '1', transform: 'none' });
    el.getAnimations().forEach((a) => a.cancel());
    const anim = el.animate(
      [
        from,
        { opacity: 0, transform: `translate(${opts.x ?? 0}px, ${opts.y ?? 6}px) scale(${opts.scale ?? 0.96})` },
      ],
      { duration: Math.round((opts.duration ?? 0.16) * 1000), easing: EASE_IN, fill: 'forwards' }
    );
    anim.onfinish = onComplete;
    return anim;
  },

  staggerItems() {
    /* intentionally a no-op: per-item stagger caused visible jitter in menus */
  },

  modalIn(backdrop: HTMLElement | null, box: HTMLElement | null) {
    if (prefersReducedMotion()) return;
    backdrop?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out', fill: 'backwards' });
    const sp = spring('gentle');
    box?.animate(
      [
        { opacity: 0, transform: 'translateY(22px) scale(0.93)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: sp.duration, easing: sp.easing, fill: 'backwards' }
    );
  },

  modalOut(backdrop: HTMLElement | null, box: HTMLElement | null, onComplete: () => void) {
    if (prefersReducedMotion() || (!backdrop && !box)) {
      onComplete();
      return;
    }
    const opts = { duration: 170, easing: EASE_IN, fill: 'forwards' as FillMode };
    backdrop?.animate([{ opacity: 1 }, { opacity: 0 }], opts);
    const a = box?.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(8px) scale(0.97)' },
      ],
      opts
    );
    if (a) a.onfinish = onComplete;
    else window.setTimeout(onComplete, 170);
  },

  slideIndicator(
    pill: HTMLElement | null,
    target: HTMLElement | null,
    immediate = false
  ) {
    if (!pill || !target) return;
    const x = target.offsetLeft;
    const y = target.offsetTop;
    const w = target.offsetWidth;
    const h = target.offsetHeight;
    if (w <= 0 || h <= 0) return;

    if (immediate || prefersReducedMotion()) {
      gsap.set(pill, { x, y, width: w, height: h, opacity: 1 });
      return;
    }
    gsap.to(pill, {
      x,
      y,
      width: w,
      height: h,
      opacity: 1,
      duration: 0.42,
      ease: 'back.out(1.25)',
      force3D: true,
      overwrite: 'auto',
    });
  },

  /** Confirmation bump: used after a selection lands. Presses themselves are handled in CSS. */
  springTap(el: HTMLElement | null) {
    if (!el || prefersReducedMotion()) return;
    const sp = spring('bouncy');
    el.animate([{ scale: 0.9 }, { scale: 1 }], { duration: sp.duration, easing: sp.easing });
  },

  animateCamera(
    view: ViewState,
    target: ViewState,
    onFrame: () => void,
    duration = 0.32
  ) {
    if (activeCameraTween) {
      activeCameraTween.kill();
      activeCameraTween = null;
    }
    if (prefersReducedMotion()) {
      view.x = target.x;
      view.y = target.y;
      view.z = target.z;
      onFrame();
      return;
    }
    const proxy = { x: view.x, y: view.y, z: view.z };
    activeCameraTween = gsap.to(proxy, {
      x: target.x,
      y: target.y,
      z: target.z,
      duration,
      ease: 'power3.out',
      onUpdate: () => {
        view.x = proxy.x;
        view.y = proxy.y;
        view.z = proxy.z;
        onFrame();
      },
      onComplete: () => {
        view.x = target.x;
        view.y = target.y;
        view.z = target.z;
        activeCameraTween = null;
        onFrame();
      },
    });
  },

  cancelCamera() {
    if (activeCameraTween) {
      activeCameraTween.kill();
      activeCameraTween = null;
    }
  },

  pageTurn(el: HTMLElement | null, dir: 1 | -1) {
    if (!el || prefersReducedMotion()) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.55, x: dir * 24 },
      {
        opacity: 1,
        x: 0,
        duration: 0.28,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
      }
    );
  },

  pulse(el: HTMLElement | null) {
    if (!el || prefersReducedMotion()) return;
    gsap.fromTo(
      el,
      { opacity: 0.55, scale: 0.94 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)', force3D: true, clearProps: 'transform,opacity' }
    );
  },
};

/**
 * Sizes the pressed state to the control: small icon buttons dip further than wide rows,
 * so a press always reads as the same physical depth.
 */
export function installPressFeedback(): void {
  document.addEventListener(
    'pointerdown',
    (e) => {
      const btn = (e.target as Element | null)?.closest?.('button, [role="button"]') as HTMLElement | null;
      if (!btn || btn.dataset.pressSized) return;
      const w = btn.offsetWidth;
      btn.style.setProperty('--ss-press', w < 56 ? '0.88' : w < 140 ? '0.94' : '0.985');
      btn.dataset.pressSized = '1';
    },
    { passive: true, capture: true }
  );
}
