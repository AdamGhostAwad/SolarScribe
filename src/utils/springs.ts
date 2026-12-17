/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
/**
 * Spring physics for the whole UI.
 * A damped spring is simulated once, sampled into a CSS linear() easing, and reused by
 * both the Web Animations API and plain CSS transitions (via --ss-spring-* variables).
 */

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
}

export interface SpringCurve {
  easing: string;
  duration: number;
}

export const SPRINGS = {
  /** Buttons, toggles, small controls. Quick with a hint of overshoot. */
  snappy: { stiffness: 620, damping: 36 },
  /** Popovers and menus. Settles fast, almost no overshoot. */
  smooth: { stiffness: 380, damping: 34 },
  /** Dialogs and large surfaces. Soft and weighty. */
  gentle: { stiffness: 260, damping: 28 },
  /** Confirmations: selected state, toasts, drops. Visible overshoot. */
  bouncy: { stiffness: 520, damping: 21 },
} as const satisfies Record<string, SpringConfig>;

export type SpringName = keyof typeof SPRINGS;

const cache = new Map<string, SpringCurve>();

export const supportsLinearEasing = (): boolean =>
  typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)');

/** Simulates a unit step response and returns a linear() easing plus the time it takes to settle. */
export function springCurve(cfg: SpringConfig): SpringCurve {
  const { stiffness, damping, mass = 1 } = cfg;
  const key = `${stiffness}/${damping}/${mass}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const dt = 1 / 240;
  let x = 0;
  let v = 0;
  const samples: number[] = [0];
  let settledFor = 0;
  let t = 0;
  while (t < 2.5) {
    const a = (-stiffness * (x - 1) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    t += dt;
    samples.push(x);
    if (Math.abs(x - 1) < 0.0006 && Math.abs(v) < 0.004) {
      settledFor += dt;
      if (settledFor > 0.03) break;
    } else {
      settledFor = 0;
    }
  }
  samples[samples.length - 1] = 1;

  const points = Math.min(48, Math.max(12, Math.round(t * 60)));
  const out: string[] = [];
  for (let i = 0; i <= points; i++) {
    const s = samples[Math.min(samples.length - 1, Math.round((i / points) * (samples.length - 1)))];
    out.push(String(Math.round(s * 10000) / 10000));
  }
  const curve: SpringCurve = {
    easing: supportsLinearEasing() ? `linear(${out.join(', ')})` : 'cubic-bezier(0.34, 1.3, 0.64, 1)',
    duration: Math.round(t * 1000),
  };
  cache.set(key, curve);
  return curve;
}

export function spring(name: SpringName): SpringCurve {
  return springCurve(SPRINGS[name]);
}

/** Exposes every preset to CSS: transition: scale var(--ss-spring-snappy-ms) var(--ss-spring-snappy); */
export function installSpringVars(root: HTMLElement = document.documentElement): void {
  (Object.keys(SPRINGS) as SpringName[]).forEach((name) => {
    const c = spring(name);
    root.style.setProperty(`--ss-spring-${name}`, c.easing);
    root.style.setProperty(`--ss-spring-${name}-ms`, `${c.duration}ms`);
  });
}
