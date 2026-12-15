export type Ease = (t: number) => number;

export const linear: Ease = (t) => t;
export const easeOutQuad: Ease = (t) => 1 - (1 - t) * (1 - t);
export const easeInOutCubic: Ease = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutCubic: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack: Ease = (t) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Smoothing eksponensial yang tidak bergantung frame rate. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Animasi skalar berbasis durasi dengan easing. */
export class Anim {
  value: number;
  private from: number;
  private to: number;
  private t = 1;
  private dur = 1;
  private ease: Ease = easeOutCubic;

  constructor(v = 0) {
    this.value = v;
    this.from = v;
    this.to = v;
  }

  get target(): number {
    return this.to;
  }

  get running(): boolean {
    return this.t < 1;
  }

  set(to: number, dur: number, ease: Ease = easeOutCubic): void {
    if (Math.abs(to - this.to) < 1e-6) return;
    this.from = this.value;
    this.to = to;
    this.dur = Math.max(dur, 1e-4);
    this.ease = ease;
    this.t = 0;
  }

  snap(v: number): void {
    this.value = v;
    this.from = v;
    this.to = v;
    this.t = 1;
  }

  update(dt: number): number {
    if (this.t >= 1) {
      this.value = this.to;
      return this.value;
    }
    this.t = Math.min(1, Math.max(0, this.t + dt / this.dur));
    this.value = this.from + (this.to - this.from) * this.ease(this.t);
    return this.value;
  }
}
