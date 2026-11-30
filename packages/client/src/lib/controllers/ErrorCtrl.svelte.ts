import { sanitizeText } from '@boilerplate/shared-lib';

export type ErrorType = 'system' | 'network';

export interface ErrorItem {
  id: string;
  message: string;
  type: ErrorType;
  timestamp: number;
}

const MAX_ERRORS = 10;
const AUTO_DISMISS_MS = 30_000;

/**
 * Sanitized, auto-dismissing, bounded error notification store.
 * Implements the Svelte readable store contract (`subscribe`) so it works both
 * reactively in `.svelte` templates (`$errorCtrl`) and in plain Vitest Node tests.
 */
export class ErrorCtrl {
  private items: ErrorItem[] = [];
  private counter = 0;
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly listeners = new Set<(value: ErrorItem[]) => void>();

  public get errors(): ErrorItem[] {
    return this.items;
  }

  public subscribe(listener: (value: ErrorItem[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.items);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.items);
    }
  }

  public push(message: string, type: ErrorType = 'system', autoDismissMs = AUTO_DISMISS_MS): string {
    const clean = sanitizeText(message, 500) || 'An unexpected error occurred.';
    const id = `err-${++this.counter}-${Date.now()}`;
    const item: ErrorItem = { id, message: clean, type, timestamp: Date.now() };

    const next = [...this.items, item];
    if (next.length > MAX_ERRORS) {
      const removed = next.shift();
      if (removed) this.clearTimer(removed.id);
    }
    this.items = next;
    this.notify();

    if (autoDismissMs > 0 && typeof setTimeout !== 'undefined') {
      const timer = setTimeout(() => this.dismiss(id), autoDismissMs);
      this.timers.set(id, timer);
    }
    return id;
  }

  public dismiss(id: string): void {
    this.clearTimer(id);
    this.items = this.items.filter((e) => e.id !== id);
    this.notify();
  }

  public clear(): void {
    for (const id of this.timers.keys()) {
      this.clearTimer(id);
    }
    this.items = [];
    this.notify();
  }

  private clearTimer(id: string): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }
}

export const errorCtrl = new ErrorCtrl();
