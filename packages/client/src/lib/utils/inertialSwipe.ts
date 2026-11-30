/**
 * Momentum + elastic rubber-band overscroll helper for horizontal touch/drag carousels.
 */
export class InertialSwipe {
  private el: HTMLElement | null = null;
  private animId: number | null = null;
  private startX = 0;
  private lastX = 0;
  private lastTime = 0;
  private velocity = 0;

  public bind(el: HTMLElement): void {
    this.unbind();
    this.el = el;
  }

  public unbind(): void {
    this.stopAnimation();
    this.el = null;
  }

  public start(clientX: number): void {
    this.stopAnimation();
    this.startX = clientX;
    this.lastX = clientX;
    this.lastTime = performance.now();
    this.velocity = 0;
  }

  public applyDrag(clientX: number, scrollStartLeft: number): number {
    if (!this.el) return scrollStartLeft;
    const now = performance.now();
    const dt = Math.max(1, now - this.lastTime);
    const dx = clientX - this.lastX;
    this.velocity = dx / dt;
    this.lastX = clientX;
    this.lastTime = now;

    const maxScroll = Math.max(0, this.el.scrollWidth - this.el.clientWidth);
    const rawTarget = scrollStartLeft - (clientX - this.startX);
    if (rawTarget < 0) return rawTarget * 0.35;
    if (rawTarget > maxScroll) return maxScroll + (rawTarget - maxScroll) * 0.35;
    return rawTarget;
  }

  public end(): void {
    if (!this.el) return;
    const el = this.el;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);

    if (el.scrollLeft < 0) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }
    if (el.scrollLeft > maxScroll) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
      return;
    }

    let v = this.velocity * 16;
    const step = () => {
      if (Math.abs(v) < 0.4) {
        this.animId = null;
        return;
      }
      el.scrollLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft - v));
      v *= 0.92;
      this.animId = requestAnimationFrame(step);
    };
    if (Math.abs(v) >= 0.4 && typeof requestAnimationFrame === 'function') {
      this.animId = requestAnimationFrame(step);
    }
  }

  private stopAnimation(): void {
    if (this.animId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }
}
