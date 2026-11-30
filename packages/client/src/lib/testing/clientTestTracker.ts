/**
 * Hermetic lifecycle manager for client-side Vitest suites.
 * Tracks timers and custom cleanup callbacks so unit tests leave no dangling state.
 */
export class ClientTestTracker {
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly cleanups: Array<() => void | Promise<void>> = [];

  public trackTimer(timer: ReturnType<typeof setTimeout>): ReturnType<typeof setTimeout> {
    this.timers.add(timer);
    return timer;
  }

  public onCleanup(fn: () => void | Promise<void>): void {
    this.cleanups.push(fn);
  }

  public async cleanup(): Promise<void> {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();

    for (const fn of this.cleanups.splice(0).reverse()) {
      try {
        await fn();
      } catch {
        // Continue cleanup
      }
    }
  }
}
