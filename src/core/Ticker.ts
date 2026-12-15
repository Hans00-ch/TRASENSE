export class Ticker {
  private raf = 0;
  private last = 0;
  private t0 = 0;
  private running = false;

  constructor(private readonly cb: (dt: number, elapsed: number) => void) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else this.resume();
    });
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    if (!this.t0) this.t0 = this.last;
    this.raf = requestAnimationFrame(this.loop);
  }

  pause(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  resume(): void {
    if (this.running) return;
    this.last = performance.now();
    this.start();
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 1 / 20);
    this.last = now;
    this.cb(dt, (now - this.t0) / 1000);
  };
}
